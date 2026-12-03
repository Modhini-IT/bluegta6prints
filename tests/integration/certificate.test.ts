import { describe, it, expect, beforeAll } from "vitest";
import { generateCertificatePdf } from "@/lib/certificates/generator";
import { issueCertificate, verifyCertificate, revokeCertificate } from "@/lib/certificates/service";
import { registerParticipant } from "@/lib/registrations/service";
import { recordAttendance } from "@/lib/attendance/service";
import { getDb, runMigrations } from "@/lib/db";
import crypto from "node:crypto";

describe("Certificate System Integration", () => {
  let certRegId: string;
  const testEventId = "cert-event-" + crypto.randomBytes(4).toString("hex");

  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);

    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT OR REPLACE INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, certificate_enabled, created_at, updated_at)
            VALUES (?, 'Grand Finale', ?, '01', 'Desc', 'Detail', 'Hackathon', 'completed', 'Audi', '2026-27', 'Yesterday', 100, 1, 1, ?, ?)`,
      args: [testEventId, testEventId, now, now],
    });

    const reg = await registerParticipant({
      eventId: testEventId,
      fullName: "Elena Champion",
      email: "elena@test.com",
      college: "SVCE",
      department: "CSE",
      yearOfStudy: "3rd Year",
    });

    certRegId = reg.registrationId!;

    await recordAttendance({
      identifier: certRegId,
      scannedBy: "Lead Admin",
      method: "manual",
    });
  });

  it("generates genuine PDF bytes with %PDF header", async () => {
    const pdfBytes = await generateCertificatePdf({
      certificateNumber: "CERT-TEST-1234",
      recipientName: "Elena Champion",
      eventName: "Grand Finale Hackathon",
      category: "Excellence",
      issueDate: "October 23, 2026",
      verificationUrl: "http://localhost:3000/verify/CERT-TEST-1234",
    });

    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // Verify PDF Magic Bytes %PDF-
    const header = Buffer.from(pdfBytes.slice(0, 5)).toString("utf-8");
    expect(header).toBe("%PDF-");
  });

  it("issues certificate, verifies public authenticity, and handles revocation", async () => {
    // 1. Issue
    const issueRes = await issueCertificate({
      registrationId: certRegId,
      category: "Excellence",
      issuedBy: "Dr. C. Jayakumar",
    });

    expect(issueRes.success).toBe(true);
    expect(issueRes.certificateNumber).toMatch(/^CERT-/);

    const certNum = issueRes.certificateNumber!;

    // 2. Verify Valid State
    const verifyValid = await verifyCertificate(certNum);
    expect(verifyValid.found).toBe(true);
    expect(verifyValid.status).toBe("valid");
    expect(verifyValid.recipientName).toBe("Elena Champion");
    expect(verifyValid.category).toBe("Excellence");

    // 3. Revoke
    const revokeRes = await revokeCertificate({
      certificateNumber: certNum,
      reason: "Submitted under invalid project team eligibility criteria",
      revokedBy: "Compliance Admin",
    });
    expect(revokeRes.success).toBe(true);

    // 4. Verify Revoked State
    const verifyRevoked = await verifyCertificate(certNum);
    expect(verifyRevoked.found).toBe(true);
    expect(verifyRevoked.status).toBe("revoked");
    expect(verifyRevoked.revocationReason).toContain("invalid project team eligibility");

    // 5. Verify Unknown Certificate
    const verifyUnknown = await verifyCertificate("CERT-DOES-NOT-EXIST-0000");
    expect(verifyUnknown.found).toBe(false);
    expect(verifyUnknown.status).toBe("not_found");
  });
});
