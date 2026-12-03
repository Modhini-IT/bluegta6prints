import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import crypto from "node:crypto";

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Administrator role required." }, { status: 403 });
  }

  const searchParams = req.nextUrl.searchParams;
  const eventId = searchParams.get("eventId");
  const status = searchParams.get("status");
  const query = searchParams.get("q") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const offset = (page - 1) * limit;

  const db = getDb();

  let countSql = "SELECT COUNT(*) as total FROM registrations r WHERE 1=1";
  let dataSql = `
    SELECT r.id, r.event_id, r.full_name, r.email, r.college, r.department, r.year_of_study, r.phone, r.status, r.check_in_code, r.answers_json, r.created_at,
           e.title as event_title, e.slug as event_slug,
           a.attended_at,
           c.certificate_number, c.status as certificate_status
    FROM registrations r
    JOIN events e ON r.event_id = e.id
    LEFT JOIN attendance_records a ON r.id = a.registration_id
    LEFT JOIN certificates c ON r.id = c.registration_id AND c.status = 'valid'
    WHERE 1=1
  `;

  const countArgs: any[] = [];
  const dataArgs: any[] = [];

  if (eventId && eventId !== "all") {
    countSql += " AND r.event_id = ?";
    dataSql += " AND r.event_id = ?";
    countArgs.push(eventId);
    dataArgs.push(eventId);
  }

  if (status && status !== "all") {
    countSql += " AND r.status = ?";
    dataSql += " AND r.status = ?";
    countArgs.push(status);
    dataArgs.push(status);
  }

  if (query.trim()) {
    const qWildcard = `%${query.trim()}%`;
    const searchClause = " AND (r.full_name LIKE ? OR r.email LIKE ? OR r.id LIKE ? OR r.check_in_code LIKE ?)";
    countSql += searchClause;
    dataSql += searchClause;
    countArgs.push(qWildcard, qWildcard, qWildcard, qWildcard);
    dataArgs.push(qWildcard, qWildcard, qWildcard, qWildcard);
  }

  dataSql += " ORDER BY r.created_at DESC LIMIT ? OFFSET ?";
  dataArgs.push(limit, offset);

  const [countRes, dataRes] = await Promise.all([
    db.execute({ sql: countSql, args: countArgs }),
    db.execute({ sql: dataSql, args: dataArgs }),
  ]);

  const total = Number(countRes.rows[0].total);

  return NextResponse.json({
    registrations: dataRes.rows.map((r) => {
      let answers: Record<string, any> | null = null;
      try {
        if (r.answers_json) {
          answers = JSON.parse(String(r.answers_json));
        }
      } catch {}

      return {
        id: r.id,
        eventId: r.event_id,
        eventTitle: r.event_title,
        fullName: r.full_name,
        email: r.email,
        college: r.college,
        department: r.department,
        yearOfStudy: r.year_of_study,
        phone: r.phone,
        status: r.status,
        checkInCode: r.check_in_code,
        attendedAt: r.attended_at,
        certificateNumber: r.certificate_number,
        certificateStatus: r.certificate_status,
        answers,
        createdAt: r.created_at,
      };
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function PUT(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  try {
    const { id, status, fullName, email, college, department, yearOfStudy, phone } = await req.json();

    if (!id) {
      return NextResponse.json({ error: "Registration ID is required" }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();

    const existingRes = await db.execute({
      sql: "SELECT * FROM registrations WHERE id = ?",
      args: [id],
    });

    if (existingRes.rows.length === 0) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const existing = existingRes.rows[0];

    await db.execute({
      sql: `UPDATE registrations 
            SET status = COALESCE(?, status),
                full_name = COALESCE(?, full_name),
                email = COALESCE(?, email),
                college = COALESCE(?, college),
                department = COALESCE(?, department),
                year_of_study = COALESCE(?, year_of_study),
                phone = COALESCE(?, phone),
                updated_at = ?
            WHERE id = ?`,
      args: [
        status || null,
        fullName || null,
        email || null,
        college || null,
        department || null,
        yearOfStudy || null,
        phone || null,
        now,
        id,
      ],
    });

    // Record audit trail
    await db.execute({
      sql: `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details_json, created_at)
            VALUES (?, ?, 'update_registration', 'registration', ?, ?, ?)`,
      args: [
        "aud_" + crypto.randomBytes(8).toString("hex"),
        admin.id,
        id,
        JSON.stringify({ previous: existing, updated: { status, fullName, email } }),
        now,
      ],
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update registration" }, { status: 500 });
  }
}
