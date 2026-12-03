import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { getEmailQuotaStatus } from "@/lib/email/queue";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Administrator role required." }, { status: 403 });
  }

  const db = getDb();

  const [eventsRes, regRes, attRes, certRes, emailRes, emailQuota] = await Promise.all([
    db.execute("SELECT COUNT(*) as total, SUM(CASE WHEN status = 'coming' THEN 1 ELSE 0 END) as upcoming FROM events"),
    db.execute("SELECT COUNT(*) as total, SUM(CASE WHEN status != 'cancelled' THEN 1 ELSE 0 END) as active FROM registrations"),
    db.execute("SELECT COUNT(*) as total FROM attendance_records"),
    db.execute("SELECT COUNT(*) as total, SUM(CASE WHEN status = 'valid' THEN 1 ELSE 0 END) as valid, SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) as revoked FROM certificates"),
    db.execute("SELECT COUNT(*) as total, SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent, SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed, SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending FROM email_jobs"),
    getEmailQuotaStatus(),
  ]);

  return NextResponse.json({
    events: {
      total: Number(eventsRes.rows[0].total),
      upcoming: Number(eventsRes.rows[0].upcoming || 0),
    },
    registrations: {
      total: Number(regRes.rows[0].total),
      active: Number(regRes.rows[0].active || 0),
    },
    attendance: {
      total: Number(attRes.rows[0].total),
    },
    certificates: {
      total: Number(certRes.rows[0].total),
      valid: Number(certRes.rows[0].valid || 0),
      revoked: Number(certRes.rows[0].revoked || 0),
    },
    emails: {
      total: Number(emailRes.rows[0].total),
      sent: Number(emailRes.rows[0].sent || 0),
      failed: Number(emailRes.rows[0].failed || 0),
      pending: Number(emailRes.rows[0].pending || 0),
      quota: emailQuota,
    },
  });
}
