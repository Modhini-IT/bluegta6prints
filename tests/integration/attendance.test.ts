import { describe, it, expect, beforeAll } from "vitest";
import { recordAttendance } from "@/lib/attendance/service";
import { registerParticipant } from "@/lib/registrations/service";
import { getDb, runMigrations } from "@/lib/db";
import crypto from "node:crypto";

describe("Attendance Check-in Integration", () => {
  const testEventId = "att-event-" + crypto.randomBytes(4).toString("hex");
  let testRegId: string;
  let testCheckInCode: string;

  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);

    const now = new Date().toISOString();
    await db.execute({
      sql: `INSERT OR REPLACE INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, created_at, updated_at)
            VALUES (?, 'Attendance Event', ?, '98', 'Desc', 'Detail', 'Workshop', 'ongoing', 'Main Audi', '2026-27', 'Today', 50, 1, ?, ?)`,
      args: [testEventId, testEventId, now, now],
    });

    const reg = await registerParticipant({
      eventId: testEventId,
      fullName: "Dave Attendee",
      email: "dave.att@test.com",
      college: "SVCE",
      department: "ECE",
      yearOfStudy: "4th Year",
    });

    testRegId = reg.registrationId!;
    testCheckInCode = reg.checkInCode!;
  });

  it("successfully checks in participant via QR check-in code", async () => {
    const res = await recordAttendance({
      identifier: testCheckInCode,
      scannedBy: "Volunteer 1",
      method: "qr_scan",
    });

    expect(res.success).toBe(true);
    expect(res.alreadyCheckedIn).toBe(false);
    expect(res.participantName).toBe("Dave Attendee");
  });

  it("prevents duplicate check-in for the same registration", async () => {
    const dupRes = await recordAttendance({
      identifier: testRegId,
      scannedBy: "Volunteer 2",
      method: "manual",
    });

    expect(dupRes.success).toBe(false);
    expect(dupRes.alreadyCheckedIn).toBe(true);
    expect(dupRes.error).toContain("already checked in");
  });
});
