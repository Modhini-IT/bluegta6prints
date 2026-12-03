import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireProblemStatementAdmin } from "@/lib/problem-statements-auth";
import { attachmentDownload } from "@/lib/problem-statement-attachments";

type RouteContext = { params: Promise<{ id: string; attachmentId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const { id, attachmentId } = await context.params;
  const result = await getDb().execute({
    sql: `SELECT file_name, mime_type, file_data FROM problem_statement_attachments
          WHERE id = ? AND problem_statement_id = ?`,
    args: [attachmentId, id],
  });
  if (!result.rows.length) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  return attachmentDownload(result.rows[0]);
}
