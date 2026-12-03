import { getDb } from "@/lib/db";
import crypto from "node:crypto";

export interface CheckInResult {
  success: boolean;
  alreadyCheckedIn?: boolean;
  attendedAt?: string;
  participantName?: string;
  registrationId?: string;
  eventTitle?: string;
  error?: string;
}

/**
 * Performs an atomic attendance check-in using either the QR check-in code or registration ID.
 * Strictly prevents duplicate check-in through database constraints.
 */
export async function recordAttendance(params: {
  identifier: string; // Either check_in_code or registration_id
  scannedBy: string;
  method?: "qr_scan" | "manual";
  notes?: string;
}): Promise<CheckInResult> {
  const db = getDb();
  const input = params.identifier.trim();
  const method = params.method || "manual";
  const now = new Date().toISOString();

  // 1. Locate registration record
  const regRes = await db.execute({
    sql: `SELECT r.id, r.event_id, r.full_name, r.email, r.status, e.title as event_title
          FROM registrations r
          JOIN events e ON r.event_id = e.id
          WHERE r.id = ? OR r.check_in_code = ?`,
    args: [input, input],
  });

  if (regRes.rows.length === 0) {
    return { success: false, error: "Participant registration not found." };
  }

  const reg = regRes.rows[0];
  const registrationId = String(reg.id);
  const eventId = String(reg.event_id);
  const participantName = String(reg.full_name);
  const eventTitle = String(reg.event_title);

  // 2. Check existing attendance record
  const attRes = await db.execute({
    sql: "SELECT id, attended_at, scanned_by, method FROM attendance_records WHERE registration_id = ?",
    args: [registrationId],
  });

  if (attRes.rows.length > 0) {
    const existing = attRes.rows[0];
    return {
      success: false,
      alreadyCheckedIn: true,
      attendedAt: String(existing.attended_at),
      participantName,
      registrationId,
      eventTitle,
      error: `Participant was already checked in on ${new Date(String(existing.attended_at)).toLocaleTimeString()}.`,
    };
  }

  // 3. Insert attendance record and update registration status atomically
  const attendanceId = "att_" + crypto.randomBytes(8).toString("hex");

  try {
    await db.batch([
      {
        sql: `INSERT INTO attendance_records 
              (id, registration_id, event_id, scanned_by, method, notes, attended_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          attendanceId,
          registrationId,
          eventId,
          params.scannedBy,
          method,
          params.notes || null,
          now,
        ],
      },
      {
        sql: "UPDATE registrations SET status = 'attended', updated_at = ? WHERE id = ?",
        args: [now, registrationId],
      },
      {
        sql: `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details_json, created_at)
              VALUES (?, ?, 'check_in', 'registration', ?, ?, ?)`,
        args: [
          "aud_" + crypto.randomBytes(8).toString("hex"),
          params.scannedBy,
          registrationId,
          JSON.stringify({ method, participantName, eventTitle }),
          now,
        ],
      },
    ], "write");

    return {
      success: true,
      alreadyCheckedIn: false,
      attendedAt: now,
      participantName,
      registrationId,
      eventTitle,
    };
  } catch (err: any) {
    if (err.message && err.message.includes("UNIQUE constraint failed")) {
      return {
        success: false,
        alreadyCheckedIn: true,
        participantName,
        registrationId,
        eventTitle,
        error: "Participant was already checked in.",
      };
    }
    throw err;
  }
}
