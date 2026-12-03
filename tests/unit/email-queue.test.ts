import { describe, it, expect, beforeAll } from "vitest";
import { enqueueEmail, processEmailQueue } from "@/lib/email/queue";
import { getDb, runMigrations } from "@/lib/db";
import crypto from "node:crypto";

describe("Durable Email Outbox & Queue Processing", () => {
  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);
    // Clean mock test jobs from prior runs so test runs do not exceed the daily 300 quota
    await db.execute("DELETE FROM email_jobs WHERE recipient LIKE '%@example.com' OR recipient LIKE '%@test.com'");
  });

  it("enqueues an email job idempotently without duplicating", async () => {
    const testEmail = `test-${Date.now()}@example.com`;
    const idempotencyKey = "test_key_" + crypto.randomBytes(8).toString("hex");

    const job1 = await enqueueEmail({
      recipient: testEmail,
      subject: "Test Confirmation",
      templateName: "registration_confirmation",
      payload: { name: "Test User" },
      idempotencyKey,
    });

    expect(job1.alreadyEnqueued).toBe(false);
    expect(job1.jobId).toBeDefined();

    // Enqueue second time with same idempotency key
    const job2 = await enqueueEmail({
      recipient: testEmail,
      subject: "Test Confirmation",
      templateName: "registration_confirmation",
      payload: { name: "Test User" },
      idempotencyKey,
    });

    expect(job2.alreadyEnqueued).toBe(true);
    expect(job2.jobId).toBe(job1.jobId);
  });

  it("processes pending jobs in the queue successfully", async () => {
    const queueResult = await processEmailQueue(5);
    expect(queueResult.processed).toBeGreaterThanOrEqual(1);
    expect(queueResult.sent).toBeGreaterThanOrEqual(1);
    expect(queueResult.failed).toBe(0);
  });
});
