import { getDb } from "@/lib/db";
import { sendEmail } from "@/lib/email/transporters";
import crypto from "node:crypto";

export interface EnqueueEmailOptions {
  recipient: string;
  subject: string;
  templateName: string;
  payload: Record<string, any>;
  idempotencyKey?: string;
}

export const DAILY_EMAIL_LIMIT = 300;

/**
 * Returns current email queue health and Brevo free tier quota metrics.
 */
export async function getEmailQuotaStatus(): Promise<{
  limit: number;
  sentToday: number;
  remainingToday: number;
  pendingJobs: number;
  failedJobs: number;
}> {
  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [sentTodayRes, countsRes] = await Promise.all([
    db.execute({
      sql: `SELECT COUNT(*) as count FROM email_jobs 
            WHERE (status = 'sent' AND sent_at >= ?)
               OR (status = 'processing' AND updated_at >= ?)`,
      args: [startOfDay.toISOString(), startOfDay.toISOString()],
    }),
    db.execute(`
      SELECT 
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
      FROM email_jobs
    `),
  ]);

  const sentToday = Number(sentTodayRes.rows[0]?.count || 0);
  const remainingToday = Math.max(0, DAILY_EMAIL_LIMIT - sentToday);
  const pendingJobs = Number(countsRes.rows[0]?.pending || 0);
  const failedJobs = Number(countsRes.rows[0]?.failed || 0);

  return {
    limit: DAILY_EMAIL_LIMIT,
    sentToday,
    remainingToday,
    pendingJobs,
    failedJobs,
  };
}

/**
 * Enqueues an email into the durable `email_jobs` table.
 * Idempotency key prevents duplicate email generation.
 */
export async function enqueueEmail(options: EnqueueEmailOptions): Promise<{ jobId: string; alreadyEnqueued: boolean }> {
  const db = getDb();
  const idempotencyKey =
    options.idempotencyKey ||
    crypto
      .createHash("sha256")
      .update(`${options.recipient}:${options.templateName}:${JSON.stringify(options.payload)}`)
      .digest("hex");

  // Check if job with this idempotency key already exists
  const existing = await db.execute({
    sql: "SELECT id FROM email_jobs WHERE idempotency_key = ?",
    args: [idempotencyKey],
  });

  if (existing.rows.length > 0) {
    return {
      jobId: String(existing.rows[0].id),
      alreadyEnqueued: true,
    };
  }

  const jobId = "job_" + crypto.randomBytes(12).toString("hex");
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO email_jobs 
          (id, recipient, subject, template_name, payload_json, status, attempts, max_attempts, next_retry_at, idempotency_key, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'pending', 0, 5, ?, ?, ?, ?)`,
    args: [
      jobId,
      options.recipient,
      options.subject,
      options.templateName,
      JSON.stringify(options.payload),
      now,
      idempotencyKey,
      now,
      now,
    ],
  });

  return { jobId, alreadyEnqueued: false };
}

/**
 * Processes pending or retryable jobs from the durable email outbox.
 * Supports exponential backoff and jitter while enforcing Brevo's 300 emails/day free tier limit.
 */
export async function processEmailQueue(batchSize: number = 10): Promise<{
  processed: number;
  sent: number;
  failed: number;
  remainingToday: number;
  rateLimited?: boolean;
}> {
  const db = getDb();
  const now = new Date().toISOString();

  // 1. Check Brevo free tier daily quota
  const quota = await getEmailQuotaStatus();
  if (quota.remainingToday <= 0) {
    console.warn(
      `[Email Queue] Brevo free-tier limit reached (${quota.sentToday}/${DAILY_EMAIL_LIMIT} today). Postponing jobs until next UTC reset.`
    );
    return {
      processed: 0,
      sent: 0,
      failed: 0,
      remainingToday: 0,
      rateLimited: true,
    };
  }

  const effectiveBatchSize = Math.min(batchSize, quota.remainingToday);

  // 2. Recover stale processing jobs older than 5 minutes
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await db.execute({
    sql: "UPDATE email_jobs SET status = 'pending' WHERE status = 'processing' AND updated_at < ?",
    args: [fiveMinutesAgo],
  });

  // 3. Find candidate jobs
  const candidates = await db.execute({
    sql: `SELECT id, recipient, subject, template_name, payload_json, attempts, max_attempts 
          FROM email_jobs 
          WHERE status IN ('pending', 'failed') AND next_retry_at <= ? AND attempts < max_attempts
          ORDER BY created_at ASC
          LIMIT ?`,
    args: [now, effectiveBatchSize],
  });

  let sentCount = 0;
  let failedCount = 0;

  for (const row of candidates.rows) {
    const jobId = String(row.id);
    const recipient = String(row.recipient);
    const subject = String(row.subject);
    const payload = JSON.parse(String(row.payload_json));
    const currentAttempts = Number(row.attempts);
    const maxAttempts = Number(row.max_attempts);

    // Atomically claim job for this worker invocation
    const claimRes = await db.execute({
      sql: "UPDATE email_jobs SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending', 'failed')",
      args: [new Date().toISOString(), jobId],
    });

    if (claimRes.rowsAffected === 0) {
      // Another concurrent worker claimed or processed this job; skip to avoid duplicate emails
      continue;
    }

    const result = await sendEmail({
      to: recipient,
      subject,
      html: payload.html || `<p>${subject}</p>`,
      text: payload.text,
    });

    const finishTime = new Date().toISOString();

    if (result.success) {
      sentCount++;
      await db.execute({
        sql: `UPDATE email_jobs 
              SET status = 'sent', sent_at = ?, updated_at = ?, last_error = NULL
              WHERE id = ?`,
        args: [finishTime, finishTime, jobId],
      });
    } else {
      failedCount++;
      const nextAttempt = currentAttempts + 1;
      const isPermanentFailure = nextAttempt >= maxAttempts;

      // Exponential backoff: base 30s * 2^(attempts), plus jitter 0-15s, capped at 3600s
      const backoffSeconds = Math.min(3600, Math.pow(2, currentAttempts) * 30 + Math.floor(Math.random() * 15));
      const nextRetryDate = new Date(Date.now() + backoffSeconds * 1000).toISOString();

      await db.execute({
        sql: `UPDATE email_jobs 
              SET status = ?, attempts = ?, next_retry_at = ?, last_error = ?, updated_at = ?
              WHERE id = ?`,
        args: [
          isPermanentFailure ? "failed" : "pending",
          nextAttempt,
          nextRetryDate,
          result.error || "Unknown delivery error",
          finishTime,
          jobId,
        ],
      });
    }
  }

  return {
    processed: candidates.rows.length,
    sent: sentCount,
    failed: failedCount,
    remainingToday: Math.max(0, quota.remainingToday - sentCount),
  };
}
