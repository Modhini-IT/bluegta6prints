import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthenticatedAdmin, sanitizeCsvCell } from "@/lib/auth/admin";

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Superadmin or admin role required." }, { status: 403 });
  }

  const searchParams = req.nextUrl.searchParams;
  const eventId = searchParams.get("eventId");
  const status = searchParams.get("status");

  const db = getDb();

  let sql = `
    SELECT r.id, r.full_name, r.email, r.college, r.department, r.year_of_study, r.phone, r.status, r.check_in_code, r.answers_json, r.created_at,
           e.title as event_title,
           a.attended_at, a.method as check_in_method,
           c.certificate_number, c.status as certificate_status
    FROM registrations r
    JOIN events e ON r.event_id = e.id
    LEFT JOIN attendance_records a ON r.id = a.registration_id
    LEFT JOIN certificates c ON r.id = c.registration_id AND c.status = 'valid'
  `;

  const conditions: string[] = [];
  const args: any[] = [];

  if (eventId && eventId !== "all") {
    conditions.push("r.event_id = ?");
    args.push(eventId);
  }

  if (status && status !== "all") {
    conditions.push("r.status = ?");
    args.push(status);
  }

  if (conditions.length > 0) {
    sql += " WHERE " + conditions.join(" AND ");
  }

  sql += " ORDER BY r.created_at DESC";

  // Fetch custom form fields if single event is selected
  let customFields: { key: string; label: string }[] = [];
  if (eventId && eventId !== "all") {
    const fieldsRes = await db.execute({
      sql: "SELECT field_key, label FROM event_form_fields WHERE event_id = ? ORDER BY display_order ASC",
      args: [eventId],
    });
    const standardKeys = new Set(["full_name", "email", "college", "department", "year_of_study", "phone"]);
    customFields = fieldsRes.rows
      .filter((f) => !standardKeys.has(String(f.field_key)))
      .map((f) => ({ key: String(f.field_key), label: String(f.label) }));
  }

  const res = await db.execute({ sql, args });

  const headers = [
    "Registration ID",
    "Full Name",
    "Email Address",
    "Event",
    "College",
    "Department",
    "Year of Study",
    "Phone",
    "Status",
    "Check-in Code",
    "Attended At",
    "Check-in Method",
    "Certificate ID",
    "Registered At",
    ...(customFields.length > 0
      ? customFields.map((cf) => cf.label)
      : ["Additional Answers"]),
  ];

  const rows = res.rows.map((r) => {
    let answers: Record<string, any> = {};
    try {
      if (r.answers_json) {
        answers = JSON.parse(String(r.answers_json));
      }
    } catch {}

    const baseRow = [
      sanitizeCsvCell(r.id),
      sanitizeCsvCell(r.full_name),
      sanitizeCsvCell(r.email),
      sanitizeCsvCell(r.event_title),
      sanitizeCsvCell(r.college),
      sanitizeCsvCell(r.department),
      sanitizeCsvCell(r.year_of_study),
      sanitizeCsvCell(r.phone || ""),
      sanitizeCsvCell(r.status),
      sanitizeCsvCell(r.check_in_code),
      sanitizeCsvCell(r.attended_at || "Not attended"),
      sanitizeCsvCell(r.check_in_method || ""),
      sanitizeCsvCell(r.certificate_number || "Not issued"),
      sanitizeCsvCell(r.created_at),
    ];

    if (customFields.length > 0) {
      for (const cf of customFields) {
        baseRow.push(sanitizeCsvCell(answers[cf.key] ?? ""));
      }
    } else {
      const summary = Object.entries(answers)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" | ");
      baseRow.push(sanitizeCsvCell(summary));
    }

    return baseRow;
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.join(","))].join("\r\n");

  const filename = `registrations-${eventId || "all"}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csvContent, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
