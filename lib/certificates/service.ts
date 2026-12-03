import { getDb } from "@/lib/db";
import { enqueueEmail } from "@/lib/email/queue";
import { renderCertificateEmail } from "@/lib/email/templates";
import crypto from "node:crypto";

export interface VerificationResult {
  found: boolean;
  status: "valid" | "revoked" | "not_found";
  certificateNumber?: string;
  recipientName?: string;
  eventName?: string;
  category?: string;
  issueDate?: string;
  revocationReason?: string;
  revokedAt?: string;
}

/**
 * Issues a cryptographically unique certificate for an eligible registration.
 */
export async function issueCertificate(params: {
  registrationId: string;
  category?: string;
  issuedBy?: string;
}): Promise<{ success: boolean; certificateNumber?: string; error?: string }> {
  const db = getDb();
  const category = params.category || "Participation";
  const issuedBy = params.issuedBy || "system";

  // 1. Fetch registration & event info
  const regRes = await db.execute({
    sql: `SELECT r.id, r.full_name, r.email, r.status, r.event_id, e.title as event_title, e.slug as event_slug, e.certificate_enabled
          FROM registrations r
          JOIN events e ON r.event_id = e.id
          WHERE r.id = ?`,
    args: [params.registrationId],
  });

  if (regRes.rows.length === 0) {
    return { success: false, error: "Registration record not found" };
  }

  const reg = regRes.rows[0];

  if (Number(reg.certificate_enabled) !== 1) {
    return { success: false, error: "Certificates are disabled for this event" };
  }

  // 2. Check if already has a certificate
  const existing = await db.execute({
    sql: "SELECT id, certificate_number, status FROM certificates WHERE registration_id = ? ORDER BY created_at DESC",
    args: [params.registrationId],
  });

  if (existing.rows.length > 0) {
    const validCert = existing.rows.find((r) => r.status === "valid");
    if (validCert) {
      return {
        success: true,
        certificateNumber: String(validCert.certificate_number),
      };
    }
    // If all prior certificates were revoked, reissue a new valid certificate
    return reissueCertificate({
      registrationId: params.registrationId,
      category,
      reissuedBy: issuedBy,
      reason: "Reissued by administrator after review",
    });
  }

  // 3. Generate non-guessable cryptographic certificate number
  const slugPart = String(reg.event_slug).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  const certificateNumber = `CERT-${slugPart}-${randomPart}`;
  const certId = "cert_" + crypto.randomBytes(10).toString("hex");
  const now = new Date().toISOString();
  const todayFormatted = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // 4. Insert into certificates table
  await db.execute({
    sql: `INSERT INTO certificates 
          (id, certificate_number, registration_id, event_id, recipient_name, recipient_email, category, issue_date, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'valid', ?, ?)`,
    args: [
      certId,
      certificateNumber,
      String(reg.id),
      String(reg.event_id),
      String(reg.full_name),
      String(reg.email),
      category,
      todayFormatted,
      now,
      now,
    ],
  });

  // 5. Record issuance audit event
  await db.execute({
    sql: `INSERT INTO certificate_issuance_events 
          (id, certificate_id, action, performed_by, details, created_at)
          VALUES (?, ?, 'issued', ?, ?, ?)`,
    args: [
      "cie_" + crypto.randomBytes(8).toString("hex"),
      certId,
      issuedBy,
      `Issued category ${category}`,
      now,
    ],
  });

  // 6. Enqueue email notification to recipient
  const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const verifyUrl = `${appBaseUrl}/verify/${certificateNumber}`;
  const downloadUrl = `${appBaseUrl}/api/certificates/${certificateNumber}/download`;

  const emailContent = renderCertificateEmail({
    recipientName: String(reg.full_name),
    eventName: String(reg.event_title),
    category,
    certificateNumber,
    verifyUrl,
    downloadUrl,
  });

  await enqueueEmail({
    recipient: String(reg.email),
    subject: emailContent.subject,
    templateName: "certificate_issued",
    payload: {
      html: emailContent.html,
      text: emailContent.text,
      certificateNumber,
    },
    idempotencyKey: `cert_email_${certificateNumber}`,
  });

  return { success: true, certificateNumber };
}

/**
 * Revokes an existing certificate with reason and audit log.
 */
export async function revokeCertificate(params: {
  certificateNumber: string;
  reason: string;
  revokedBy: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = getDb();
  const now = new Date().toISOString();

  const certRes = await db.execute({
    sql: "SELECT id, status FROM certificates WHERE certificate_number = ?",
    args: [params.certificateNumber],
  });

  if (certRes.rows.length === 0) {
    return { success: false, error: "Certificate not found" };
  }

  const certId = String(certRes.rows[0].id);

  await db.execute({
    sql: `UPDATE certificates 
          SET status = 'revoked', revocation_reason = ?, revoked_at = ?, revoked_by = ?, updated_at = ?
          WHERE id = ?`,
    args: [params.reason, now, params.revokedBy, now, certId],
  });

  await db.execute({
    sql: `INSERT INTO certificate_issuance_events 
          (id, certificate_id, action, performed_by, details, created_at)
          VALUES (?, ?, 'revoked', ?, ?, ?)`,
    args: [
      "cie_" + crypto.randomBytes(8).toString("hex"),
      certId,
      params.revokedBy,
      `Revocation reason: ${params.reason}`,
      now,
    ],
  });

  return { success: true };
}

/**
 * Public verification lookup with minimal PII disclosure.
 */
export async function verifyCertificate(certificateNumber: string): Promise<VerificationResult> {
  const db = getDb();

  const res = await db.execute({
    sql: `SELECT c.certificate_number, c.recipient_name, c.category, c.issue_date, c.status, c.revocation_reason, c.revoked_at,
                 e.title as event_title
          FROM certificates c
          JOIN events e ON c.event_id = e.id
          WHERE c.certificate_number = ?`,
    args: [certificateNumber.trim()],
  });

  if (res.rows.length === 0) {
    return {
      found: false,
      status: "not_found",
    };
  }

  const row = res.rows[0];

  return {
    found: true,
    status: row.status === "revoked" ? "revoked" : "valid",
    certificateNumber: String(row.certificate_number),
    recipientName: String(row.recipient_name),
    eventName: String(row.event_title),
    category: String(row.category),
    issueDate: String(row.issue_date),
    revocationReason: row.revocation_reason ? String(row.revocation_reason) : undefined,
    revokedAt: row.revoked_at ? String(row.revoked_at) : undefined,
  };
}

/**
 * Batch issues certificates for all attended participants in an event.
 */
export async function batchIssueEventCertificates(
  eventId: string,
  category: string = "Participation",
  issuedBy: string = "admin"
): Promise<{ total: number; issued: number }> {
  const db = getDb();

  // Find attended registrations without valid certs
  const eligible = await db.execute({
    sql: `SELECT r.id 
          FROM registrations r
          WHERE r.event_id = ? AND r.status = 'attended'
          AND NOT EXISTS (
            SELECT 1 FROM certificates c WHERE c.registration_id = r.id AND c.status = 'valid'
          )`,
    args: [eventId],
  });

  let issuedCount = 0;
  for (const row of eligible.rows) {
    const res = await issueCertificate({
      registrationId: String(row.id),
      category,
      issuedBy,
    });
    if (res.success) {
      issuedCount++;
    }
  }

  return { total: eligible.rows.length, issued: issuedCount };
}

/**
 * Reissues a certificate for an attended participant.
 * If a prior valid certificate exists, it is superseded and revoked.
 * A new certificate with a distinct number is inserted with status = 'valid',
 * while preserving the revoked certificate in the audit registry for tamper verification.
 */
export async function reissueCertificate(params: {
  registrationId?: string;
  certificateNumber?: string;
  category?: string;
  reissuedBy: string;
  reason?: string;
}): Promise<{ success: boolean; certificateNumber?: string; error?: string }> {
  const db = getDb();

  let sql = `
    SELECT c.id, c.certificate_number, c.registration_id, c.event_id, c.recipient_name, c.recipient_email, c.category, c.status,
           e.title as event_title, e.slug as event_slug, e.certificate_enabled
    FROM certificates c
    JOIN events e ON c.event_id = e.id
    WHERE 
  `;
  const args: any[] = [];
  if (params.registrationId) {
    sql += "c.registration_id = ?";
    args.push(params.registrationId);
  } else if (params.certificateNumber) {
    sql += "c.certificate_number = ?";
    args.push(params.certificateNumber);
  } else {
    return { success: false, error: "registrationId or certificateNumber is required" };
  }

  sql += " ORDER BY c.created_at DESC LIMIT 1";

  const res = await db.execute({ sql, args });
  if (res.rows.length === 0) {
    return { success: false, error: "Certificate record not found" };
  }

  const priorCert = res.rows[0];
  const priorCertNumber = String(priorCert.certificate_number);

  // If the prior certificate is still valid, revoke it first with revocation reason
  if (priorCert.status === "valid") {
    await revokeCertificate({
      certificateNumber: priorCertNumber,
      reason: params.reason || "Superseded by reissued certificate",
      revokedBy: params.reissuedBy,
    });
  }

  const category = params.category || String(priorCert.category) || "Participation";
  const slugPart = String(priorCert.event_slug).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  const newCertNumber = `CERT-${slugPart}-${randomPart}`;
  const newCertId = "cert_" + crypto.randomBytes(10).toString("hex");
  const now = new Date().toISOString();
  const todayFormatted = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // Insert the newly reissued certificate into the database
  await db.execute({
    sql: `INSERT INTO certificates 
          (id, certificate_number, registration_id, event_id, recipient_name, recipient_email, category, issue_date, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'valid', ?, ?)`,
    args: [
      newCertId,
      newCertNumber,
      String(priorCert.registration_id),
      String(priorCert.event_id),
      String(priorCert.recipient_name),
      String(priorCert.recipient_email),
      category,
      todayFormatted,
      now,
      now,
    ],
  });

  // Record reissuance audit event linking both the new certificate and previous certificate number
  await db.execute({
    sql: `INSERT INTO certificate_issuance_events 
          (id, certificate_id, action, performed_by, details, created_at)
          VALUES (?, ?, 'reissued', ?, ?, ?)`,
    args: [
      "cie_" + crypto.randomBytes(8).toString("hex"),
      newCertId,
      params.reissuedBy,
      `Reissued certificate to replace ${priorCertNumber}: ${params.reason || "Reissued after review"}`,
      now,
    ],
  });

  // Enqueue notification email with new certificate details
  const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const verifyUrl = `${appBaseUrl}/verify/${newCertNumber}`;
  const downloadUrl = `${appBaseUrl}/api/certificates/${newCertNumber}/download`;

  const emailContent = renderCertificateEmail({
    recipientName: String(priorCert.recipient_name),
    eventName: String(priorCert.event_title),
    category,
    certificateNumber: newCertNumber,
    verifyUrl,
    downloadUrl,
  });

  await enqueueEmail({
    recipient: String(priorCert.recipient_email),
    subject: emailContent.subject,
    templateName: "certificate_issued",
    payload: {
      html: emailContent.html,
      text: emailContent.text,
      certificateNumber: newCertNumber,
    },
    idempotencyKey: `cert_email_${newCertNumber}`,
  });

  return { success: true, certificateNumber: newCertNumber };
}

