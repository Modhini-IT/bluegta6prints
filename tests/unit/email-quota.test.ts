import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getDb, runMigrations } from "@/lib/db";
import { enqueueEmail, processEmailQueue, getEmailQuotaStatus, DAILY_EMAIL_LIMIT } from "@/lib/email/queue";
import crypto from "node:crypto";

describe("Email Quota & ₹0 Budget Safeguards", () => {
  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);
    await db.execute("DELETE FROM email_jobs WHERE id LIKE 'sim_sent_%'");
  });

  afterAll(async () => {
    const db = getDb();
    await db.execute("DELETE FROM email_jobs WHERE id LIKE 'sim_sent_%'");
  });

  it("reports correct free tier quota of 300 emails per day", async () => {
    const quota = await getEmailQuotaStatus();
    expect(quota.limit).toBe(300);
    expect(quota.remainingToday).toBeLessThanOrEqual(300);
    expect(quota.remainingToday).toBeGreaterThanOrEqual(0);
  });

  it("halts email processing when daily quota limit of 300 emails is reached", async () => {
    const db = getDb();
    const now = new Date().toISOString();
    let newJobId = "";

    try {
      // Insert 300 simulated sent email jobs for today
      for (let i = 0; i < 300; i++) {
        const id = "sim_sent_" + crypto.randomBytes(6).toString("hex");
        await db.execute({
          sql: `INSERT OR REPLACE INTO email_jobs 
                (id, recipient, subject, template_name, payload_json, status, attempts, max_attempts, next_retry_at, idempotency_key, sent_at, created_at, updated_at)
                VALUES (?, 'user@test.com', 'Simulated', 'test', '{}', 'sent', 1, 5, ?, ?, ?, ?, ?)`,
          args: [id, now, id, now, now, now],
        });
      }

      const quota = await getEmailQuotaStatus();
      expect(quota.sentToday).toBeGreaterThanOrEqual(300);
      expect(quota.remainingToday).toBe(0);

      // Enqueue a new email job
      const newJob = await enqueueEmail({
        recipient: "pending.user@test.com",
        subject: "Test Pending While Quota Full",
        templateName: "registration_confirmation",
        payload: { name: "Pending User" },
        idempotencyKey: "quota_full_test_" + crypto.randomBytes(6).toString("hex"),
      });

      newJobId = newJob.jobId;
      expect(newJob.alreadyEnqueued).toBe(false);

      // Attempt processing the queue with quota exhausted
      const result = await processEmailQueue(10);

      // Must be rateLimited and send 0 emails
      expect(result.rateLimited).toBe(true);
      expect(result.sent).toBe(0);
      expect(result.remainingToday).toBe(0);

      // Job must still be pending, NOT lost or marked failed
      const checkJob = await db.execute({
        sql: "SELECT status FROM email_jobs WHERE id = ?",
        args: [newJob.jobId],
      });
      expect(checkJob.rows[0].status).toBe("pending");
    } finally {
      await db.execute("DELETE FROM email_jobs WHERE id LIKE 'sim_sent_%'");
      if (newJobId) {
        await db.execute({
          sql: "DELETE FROM email_jobs WHERE id = ?",
          args: [newJobId],
        });
      }
    }
  });
});
