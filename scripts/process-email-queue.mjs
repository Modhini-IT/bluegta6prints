import { createClient } from "@libsql/client";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL || "file:data/dsc_events.db";
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

const db = createClient({
  url: dbUrl,
  authToken,
});

const host = process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com";
const port = parseInt(process.env.BREVO_SMTP_PORT || "587", 10);
const user = process.env.BREVO_SMTP_USER || "bfa4d1001@smtp-brevo.com";
const pass = process.env.BREVO_SMTP_KEY || "";
const fromEmail = process.env.EMAIL_FROM_ADDRESS || "bfa4d1001@smtp-brevo.com";
const fromName = process.env.EMAIL_FROM_NAME || "DSC SVCE";

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: { user, pass },
  tls: { rejectUnauthorized: true },
});

/**
 * Deliver email using configured transport with Brevo HTTPS API fallback.
 */
async function deliverEmail({ to, subject, html, text }) {
  const mode = process.env.EMAIL_TRANSPORT || "smtp";

  if (mode === "mock") {
    console.log(`[email-worker] [Mock Send] To: ${to} | Subject: ${subject}`);
    return { success: true, messageId: `mock-${Date.now()}` };
  }

  const apiKey = process.env.BREVO_API_KEY || process.env.BREVO_SMTP_KEY;
  async function tryBrevoApi() {
    if (!apiKey) {
      return { success: false, error: "Missing Brevo API key for HTTP fallback" };
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text || html.replace(/<[^>]+>/g, ""),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.message || `HTTP ${res.status}: ${res.statusText}` };
    }
    return { success: true, messageId: data.messageId || "brevo-api-ok" };
  }

  if (mode === "brevo_api") {
    return tryBrevoApi();
  }

  // SMTP Mode with automated fallback
  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ""),
    });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.warn(`[email-worker] SMTP error (${err.message}). Attempting Brevo API fallback...`);
    const fallback = await tryBrevoApi();
    if (fallback.success) return fallback;
    return { success: false, error: `SMTP: ${err.message}; Fallback: ${fallback.error}` };
  }
}

const DAILY_EMAIL_LIMIT = 300;

async function getQuotaStatus() {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [sentRes, countsRes] = await Promise.all([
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

  const sentToday = Number(sentRes.rows[0]?.count || 0);
  const remainingToday = Math.max(0, DAILY_EMAIL_LIMIT - sentToday);
  return { sentToday, remainingToday };
}

async function main() {
  console.log("[email-worker] Polling pending jobs from email_jobs...");
  const now = new Date().toISOString();

  // 1. Quota check
  const quota = await getQuotaStatus();
  if (quota.remainingToday <= 0) {
    console.warn(`[email-worker] Brevo daily limit reached (${quota.sentToday}/${DAILY_EMAIL_LIMIT}). Postponing processing.`);
    return;
  }

  // 2. Recover stale jobs older than 5 minutes
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await db.execute({
    sql: "UPDATE email_jobs SET status = 'pending' WHERE status = 'processing' AND updated_at < ?",
    args: [fiveMinAgo],
  });

  const batchSize = Math.min(10, quota.remainingToday);
  const res = await db.execute({
    sql: `SELECT id, recipient, subject, template_name, payload_json, attempts, max_attempts 
          FROM email_jobs 
          WHERE status IN ('pending', 'failed') AND next_retry_at <= ? AND attempts < max_attempts
          ORDER BY created_at ASC
          LIMIT ?`,
    args: [now, batchSize],
  });

  if (res.rows.length === 0) {
    console.log("[email-worker] No pending jobs to process.");
    return;
  }

  console.log(`[email-worker] Found ${res.rows.length} pending email job(s). Remaining quota today: ${quota.remainingToday}`);

  for (const row of res.rows) {
    const jobId = String(row.id);
    const recipient = String(row.recipient);
    const subject = String(row.subject);
    const payload = JSON.parse(String(row.payload_json));
    const currentAttempts = Number(row.attempts);
    const maxAttempts = Number(row.max_attempts);

    // Atomic claim
    const claimRes = await db.execute({
      sql: "UPDATE email_jobs SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending', 'failed')",
      args: [new Date().toISOString(), jobId],
    });

    if (claimRes.rowsAffected === 0) {
      console.log(`[email-worker] Job ${jobId} already claimed by another worker; skipping.`);
      continue;
    }

    const result = await deliverEmail({
      to: recipient,
      subject,
      html: payload.html || `<p>${subject}</p>`,
      text: payload.text,
    });

    if (result.success) {
      const finishTime = new Date().toISOString();
      await db.execute({
        sql: `UPDATE email_jobs 
              SET status = 'sent', sent_at = ?, updated_at = ?, last_error = NULL 
              WHERE id = ?`,
        args: [finishTime, finishTime, jobId],
      });
      console.log(`[email-worker] Job ${jobId} sent successfully to ${recipient} (MessageId: ${result.messageId})`);
    } else {
      console.error(`[email-worker] Error delivering job ${jobId} to ${recipient}:`, result.error);
      const nextAttempt = currentAttempts + 1;
      const isPermanent = nextAttempt >= maxAttempts;
      const backoffSec = Math.min(3600, Math.pow(2, currentAttempts) * 30 + Math.floor(Math.random() * 15));
      const nextRetryDate = new Date(Date.now() + backoffSec * 1000).toISOString();

      await db.execute({
        sql: `UPDATE email_jobs 
              SET status = ?, attempts = ?, next_retry_at = ?, last_error = ?, updated_at = ? 
              WHERE id = ?`,
        args: [
          isPermanent ? "failed" : "pending",
          nextAttempt,
          nextRetryDate,
          result.error,
          new Date().toISOString(),
          jobId,
        ],
      });
    }
  }

  console.log("[email-worker] Queue processing completed.");
}

main().catch((err) => {
  console.error("[email-worker] Worker error:", err);
  process.exit(1);
});
