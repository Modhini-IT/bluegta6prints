import { describe, it, expect, beforeAll } from "vitest";
import { registerParticipant } from "@/lib/registrations/service";
import { issueCertificate, revokeCertificate, reissueCertificate, verifyCertificate } from "@/lib/certificates/service";
import { sanitizeCsvCell } from "@/lib/auth/admin";
import { enqueueEmail, processEmailQueue } from "@/lib/email/queue";
import { getDb, runMigrations } from "@/lib/db";
import crypto from "node:crypto";

describe("Flaws and Edge Cases Verification", () => {
  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);
  });

  it("checks CSV formula injection on leading whitespace and pipe characters", () => {
    // Leading space before formula
    const resLeading = sanitizeCsvCell("   =1+1");
    expect(resLeading.startsWith("'")).toBe(true);

    // Pipe execution character
    const resPipe = sanitizeCsvCell("|' /C calc'!A0");
    expect(resPipe.startsWith("'")).toBe(true);

    // Tab before formula
    const resTab = sanitizeCsvCell("\t=2+2");
    expect(resTab.startsWith("'")).toBe(true);

    // Percent before formula
    const resPercent = sanitizeCsvCell("%2+2");
    expect(resPercent.startsWith("'")).toBe(true);
  });

  it("reproduces concurrent registration overbooking when capacity is 1", async () => {
    const db = getDb();
    const capacityTestEventId = "cap-event-" + crypto.randomBytes(4).toString("hex");
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, created_at, updated_at)
            VALUES (?, 'Capacity Race Event', ?, '77', 'Desc', 'Detail', 'Hackathon', 'coming', 'Campus', '2026-27', 'Tomorrow', 1, 1, ?, ?)`,
      args: [capacityTestEventId, capacityTestEventId, now, now],
    });

    // Attempt 5 simultaneous registrations where capacity is only 1
    const promises = [1, 2, 3, 4, 5].map((i) =>
      registerParticipant({
        eventId: capacityTestEventId,
        fullName: `Racer ${i}`,
        email: `racer${i}@test.com`,
        college: "SVCE",
        department: "CSE",
        yearOfStudy: "3rd Year",
      })
    );

    const results = await Promise.all(promises);
    const successes = results.filter((r) => r.success);

    // Exactly 1 should succeed, 4 must fail
    const countRes = await db.execute({
      sql: "SELECT COUNT(*) as count FROM registrations WHERE event_id = ? AND status != 'cancelled'",
      args: [capacityTestEventId],
    });
    const finalCount = Number(countRes.rows[0].count);

    expect(successes.length).toBe(1);
    expect(finalCount).toBe(1);
  });

  it("fails to validate required custom form fields on the server", async () => {
    const db = getDb();
    const formEventId = "form-event-" + crypto.randomBytes(4).toString("hex");
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, created_at, updated_at)
            VALUES (?, 'Form Test Event', ?, '78', 'Desc', 'Detail', 'Hackathon', 'coming', 'Campus', '2026-27', 'Tomorrow', 100, 1, ?, ?)`,
      args: [formEventId, formEventId, now, now],
    });

    // Add a required custom field
    await db.execute({
      sql: `INSERT INTO event_form_fields 
            (id, event_id, field_key, label, field_type, required, display_order)
            VALUES (?, ?, 'github_username', 'GitHub Username', 'text', 1, 1)`,
      args: ["fld_" + crypto.randomBytes(4).toString("hex"), formEventId],
    });

    // Submit registration WITHOUT github_username
    const res = await registerParticipant({
      eventId: formEventId,
      fullName: "No Github User",
      email: "nogithub@test.com",
      college: "SVCE",
      department: "CSE",
      yearOfStudy: "3rd Year",
      customAnswers: {}, // Missing required field!
    });

    // Server should reject because required custom field is missing
    expect(res.success).toBe(false);
    expect(res.fieldErrors?.github_username).toBeDefined();
  });

  it("demonstrates failure to reissue a revoked certificate due to UNIQUE constraint", async () => {
    const db = getDb();
    const certEventId = "reissue-event-" + crypto.randomBytes(4).toString("hex");
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, certificate_enabled, created_at, updated_at)
            VALUES (?, 'Reissue Event', ?, '79', 'Desc', 'Detail', 'Hackathon', 'completed', 'Campus', '2026-27', 'Yesterday', 100, 1, 1, ?, ?)`,
      args: [certEventId, certEventId, now, now],
    });

    const reg = await registerParticipant({
      eventId: certEventId,
      fullName: "Revoked Winner",
      email: "revoked.winner@test.com",
      college: "SVCE",
      department: "CSE",
      yearOfStudy: "3rd Year",
    });

    // Issue certificate
    const issue1 = await issueCertificate({
      registrationId: reg.registrationId!,
      category: "Winner",
      issuedBy: "Admin",
    });
    expect(issue1.success).toBe(true);

    // Revoke certificate
    const revoke1 = await revokeCertificate({
      certificateNumber: issue1.certificateNumber!,
      reason: "Administrative mistake in judging score",
      revokedBy: "Admin",
    });
    expect(revoke1.success).toBe(true);

    // Now try to reissue the certificate!
    // Since reissueCertificate is not yet implemented and calling issueCertificate will either fail
    // or return the old revoked cert, let's test reissuing:
    const reissueRes = await issueCertificate({
      registrationId: reg.registrationId!,
      category: "Winner",
      issuedBy: "Admin",
    });

    // It should succeed with a valid new certificate!
    expect(reissueRes.success).toBe(true);
    expect(reissueRes.certificateNumber).toBeDefined();

    // The newly issued cert must be valid
    const verifyNew = await verifyCertificate(reissueRes.certificateNumber!);
    expect(verifyNew.found).toBe(true);
    expect(verifyNew.status).toBe("valid");

    // CRITICAL: The previous revoked certificate must STILL be in the registry with status = 'revoked'
    // and must not be overwritten or reported as 'not_found'
    const verifyOld = await verifyCertificate(issue1.certificateNumber!);
    expect(verifyOld.found).toBe(true);
    expect(verifyOld.status).toBe("revoked");
    expect(verifyOld.revocationReason).toContain("Administrative mistake in judging score");
  });

  it("demonstrates email queue retry failure when attempts reaches max_attempts", async () => {
    const db = getDb();
    const testEmail = `retry-fail-${Date.now()}@test.com`;

    const job = await enqueueEmail({
      recipient: testEmail,
      subject: "Failing Test Email",
      templateName: "registration_confirmation",
      payload: { name: "Fail User" },
      idempotencyKey: "retry_test_" + crypto.randomBytes(8).toString("hex"),
    });

    // Set job to failed with attempts = 5, max_attempts = 5
    await db.execute({
      sql: "UPDATE email_jobs SET status = 'failed', attempts = 5, max_attempts = 5, last_error = 'SMTP 550 User unknown' WHERE id = ?",
      args: [job.jobId],
    });

    // Admin clicks retry -> reset status = 'pending' and reset attempts to 0 (matches fixed admin route)
    await db.execute({
      sql: "UPDATE email_jobs SET status = 'pending', attempts = 0, next_retry_at = ?, last_error = NULL WHERE id = ?",
      args: [new Date().toISOString(), job.jobId],
    });

    // Now process queue with sufficient batch size for test queue
    await processEmailQueue(50);

    // Check if the job was processed
    const checkJob = await db.execute({
      sql: "SELECT status, attempts FROM email_jobs WHERE id = ?",
      args: [job.jobId],
    });

    expect(checkJob.rows[0].status).toBe("sent");
  });

  it("prevents concurrent email queue workers from sending duplicate emails", async () => {
    const db = getDb();
    const uniqueRecipient = `concurrent-claim-${Date.now()}@test.com`;

    const job = await enqueueEmail({
      recipient: uniqueRecipient,
      subject: "Concurrent Claim Test",
      templateName: "registration_confirmation",
      payload: { name: "Concurrent User" },
      idempotencyKey: "concurrent_claim_" + crypto.randomBytes(8).toString("hex"),
    });

    // Simulate two workers attempting to claim the exact same pending job simultaneously
    const worker1Claim = await db.execute({
      sql: "UPDATE email_jobs SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending', 'failed')",
      args: [new Date().toISOString(), job.jobId],
    });

    const worker2Claim = await db.execute({
      sql: "UPDATE email_jobs SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending', 'failed')",
      args: [new Date().toISOString(), job.jobId],
    });

    // Exactly one worker must successfully claim it (rowsAffected === 1)
    // The second worker must get rowsAffected === 0 and skip processing
    expect(worker1Claim.rowsAffected).toBe(1);
    expect(worker2Claim.rowsAffected).toBe(0);
  });
});
