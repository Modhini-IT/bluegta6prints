import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { processEmailQueue } from "@/lib/email/queue";

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Administrator role required." }, { status: 403 });
  }

  const db = getDb();
  const res = await db.execute({
    sql: `SELECT id, recipient, subject, template_name, status, attempts, max_attempts, next_retry_at, last_error, sent_at, created_at
          FROM email_jobs 
          ORDER BY created_at DESC 
          LIMIT 50`,
    args: [],
  });

  return NextResponse.json({
    jobs: res.rows.map((r) => ({
      id: r.id,
      recipient: r.recipient,
      subject: r.subject,
      templateName: r.template_name,
      status: r.status,
      attempts: r.attempts,
      maxAttempts: r.max_attempts,
      nextRetryAt: r.next_retry_at,
      lastError: r.last_error,
      sentAt: r.sent_at,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  try {
    const { jobId } = await req.json().catch(() => ({}));
    const db = getDb();

    if (jobId) {
      // Reset specific job to pending and reset attempts to 0 so it gets retried immediately
      await db.execute({
        sql: "UPDATE email_jobs SET status = 'pending', attempts = 0, next_retry_at = ?, last_error = NULL WHERE id = ?",
        args: [new Date().toISOString(), jobId],
      });
    }

    const result = await processEmailQueue(20);
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to process email queue" }, { status: 500 });
  }
}
