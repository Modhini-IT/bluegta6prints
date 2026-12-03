import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { rowToProblemStatement, rowToProblemStatementAttachment } from "@/lib/problem-statements";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const db = getDb();
  const result = await db.execute({
    sql: "SELECT * FROM problem_statements WHERE id = ? AND status = 'published'",
    args: [id],
  });
  if (!result.rows.length) return NextResponse.json({ error: "Mission briefing not found." }, { status: 404 });
  const attachments = await db.execute({
    sql: `SELECT id, problem_statement_id, file_name, mime_type, file_size, display_order
          FROM problem_statement_attachments WHERE problem_statement_id = ?
          ORDER BY display_order ASC, created_at ASC`,
    args: [id],
  });
  return NextResponse.json({
    statement: rowToProblemStatement(result.rows[0] as Record<string, unknown>),
    attachments: attachments.rows.map((row) => rowToProblemStatementAttachment(row as Record<string, unknown>)),
    submissionCount: 0,
  });
}
