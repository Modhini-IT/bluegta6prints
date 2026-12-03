import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import crypto from "node:crypto";

export async function GET(req: NextRequest) {
  const db = getDb();
  const admin = await getAuthenticatedAdmin();
  const searchParams = req.nextUrl.searchParams;
  const statusFilter = searchParams.get("status");

  let sql = `
    SELECT e.*, 
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') as registration_count,
      (SELECT COUNT(*) FROM attendance_records a WHERE a.event_id = e.id) as attendance_count
    FROM events e
  `;
  const args: any[] = [];
  const conditions: string[] = [];

  // Public users only see published non-archived events
  if (!admin) {
    conditions.push("e.is_published = 1 AND e.status != 'archived'");
  }

  if (statusFilter && statusFilter !== "all") {
    conditions.push("e.status = ?");
    args.push(statusFilter);
  }

  if (conditions.length > 0) {
    sql += " WHERE " + conditions.join(" AND ");
  }

  sql += " ORDER BY e.created_at DESC";

  const res = await db.execute({ sql, args });

  return NextResponse.json({
    events: res.rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      number: row.number,
      description: row.description,
      detailedDescription: row.detailed_description,
      category: row.category,
      status: row.status,
      venue: row.venue,
      academicYear: row.academic_year,
      eventDate: row.event_date,
      registrationStart: row.registration_start,
      registrationEnd: row.registration_end,
      capacity: row.capacity,
      isPublished: Number(row.is_published) === 1,
      certificateEnabled: Number(row.certificate_enabled) === 1,
      registrationCount: Number(row.registration_count || 0),
      attendanceCount: Number(row.attendance_count || 0),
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
    const body = await req.json();
    const {
      title,
      slug,
      number,
      description,
      detailedDescription,
      category,
      status,
      venue,
      academicYear,
      eventDate,
      capacity,
      registrationStart,
      registrationEnd,
    } = body;

    if (!title || !slug || !description || !category || !venue || !eventDate) {
      return NextResponse.json({ error: "Missing required event fields" }, { status: 400 });
    }

    const db = getDb();
    const id = slug.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const now = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, registration_start, registration_end, capacity, is_published, certificate_enabled, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      args: [
        id,
        title,
        id,
        number || "01",
        description,
        detailedDescription || description,
        category,
        status || "coming",
        venue,
        academicYear || "2026-27",
        eventDate,
        registrationStart || null,
        registrationEnd || null,
        capacity ? parseInt(capacity, 10) : null,
        now,
        now,
      ],
    });

    // Add audit log
    await db.execute({
      sql: `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details_json, created_at)
            VALUES (?, ?, 'create_event', 'event', ?, ?, ?)`,
      args: [
        "aud_" + crypto.randomBytes(8).toString("hex"),
        admin.id,
        id,
        JSON.stringify({ title, category }),
        now,
      ],
    });

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create event" }, { status: 500 });
  }
}
