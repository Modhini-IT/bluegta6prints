import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { attachmentDownload } from "@/lib/problem-statement-attachments";

type RouteContext = { params: Promise<{ id: string; attachmentId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id, attachmentId } = await context.params;
  const result = await getDb().execute({
    sql: `SELECT a.file_name, a.mime_type, a.file_data
          FROM problem_statement_attachments a
          JOIN problem_statements p ON p.id = a.problem_statement_id
          WHERE a.id = ? AND p.id = ? AND p.status = 'published'`,
    args: [attachmentId, id],
  });
  if (!result.rows.length) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  return attachmentDownload(result.rows[0], "public, max-age=60, stale-while-revalidate=300");
}
