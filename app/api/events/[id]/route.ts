import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();

  const eventRes = await db.execute({
    sql: `SELECT e.*, 
            (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status != 'cancelled') as registration_count,
            (SELECT COUNT(*) FROM attendance_records a WHERE a.event_id = e.id) as attendance_count
          FROM events e
          WHERE e.id = ? OR e.slug = ?`,
    args: [id, id],
  });

  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const row = eventRes.rows[0];

  // Fetch custom form fields
  const fieldsRes = await db.execute({
    sql: "SELECT * FROM event_form_fields WHERE event_id = ? ORDER BY display_order ASC",
    args: [String(row.id)],
  });

  return NextResponse.json({
    event: {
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
      formFields: fieldsRes.rows.map((f) => ({
        id: f.id,
        key: f.field_key,
        label: f.label,
        type: f.field_type,
        required: Number(f.required) === 1,
        placeholder: f.placeholder,
        options: f.options_json ? JSON.parse(String(f.options_json)) : undefined,
        order: f.display_order,
      })),
    },
  });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const db = getDb();
    const now = new Date().toISOString();

    await db.execute({
      sql: `UPDATE events 
            SET title = ?, number = ?, description = ?, detailed_description = ?, category = ?, 
                status = ?, venue = ?, academic_year = ?, event_date = ?, capacity = ?, 
                registration_start = ?, registration_end = ?, is_published = ?, certificate_enabled = ?, updated_at = ?
            WHERE id = ?`,
      args: [
        body.title,
        body.number,
        body.description,
        body.detailedDescription,
        body.category,
        body.status,
        body.venue,
        body.academicYear,
        body.eventDate,
        body.capacity ? parseInt(body.capacity, 10) : null,
        body.registrationStart || null,
        body.registrationEnd || null,
        body.isPublished ? 1 : 0,
        body.certificateEnabled ? 1 : 0,
        now,
        id,
      ],
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update event" }, { status: 500 });
  }
}
