import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireProblemStatementAdmin, writeProblemStatementAudit } from "@/lib/problem-statements-auth";
import { newProblemStatementAttachmentId, safeAttachmentName, validateDocumentBytes } from "@/lib/problem-statements";

type RouteContext = { params: Promise<{ id: string }> };
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES_PER_STATEMENT = 10;

export async function POST(request: NextRequest, context: RouteContext) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const { id } = await context.params;
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_FILE_BYTES * 5 + 1024 * 1024) {
    return NextResponse.json({ error: "The upload exceeds the request size limit." }, { status: 413 });
  }

  const db = getDb();
  const statement = await db.execute({ sql: "SELECT id FROM problem_statements WHERE id = ?", args: [id] });
  if (!statement.rows.length) return NextResponse.json({ error: "Problem statement not found." }, { status: 404 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload a PDF, DOC, or DOCX document." }, { status: 400 });
  }
  const files = form.getAll("files").filter((entry): entry is File => typeof entry !== "string");
  if (!files.length || files.length > 5) {
    return NextResponse.json({ error: "Choose between one and five documents per upload." }, { status: 400 });
  }

  const currentCount = await db.execute({
    sql: "SELECT COUNT(*) AS total FROM problem_statement_attachments WHERE problem_statement_id = ?",
    args: [id],
  });
  if (Number(currentCount.rows[0].total) + files.length > MAX_FILES_PER_STATEMENT) {
    return NextResponse.json({ error: `A mission can have at most ${MAX_FILES_PER_STATEMENT} attachments.` }, { status: 400 });
  }

  const now = new Date().toISOString();
  const validatedFiles: Array<{ id: string; fileName: string; mimeType: string; bytes: Uint8Array }> = [];
  for (const file of files) {
    if (!file.size || file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: `${file.name} is empty or exceeds the 10 MB file limit.` }, { status: 413 });
    }
    const fileName = safeAttachmentName(file.name);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mimeType = validateDocumentBytes(fileName, bytes);
    if (!mimeType) {
      return NextResponse.json({ error: `${file.name} is not a supported PDF, DOC, or DOCX file.` }, { status: 415 });
    }
    validatedFiles.push({ id: newProblemStatementAttachmentId(), fileName, mimeType, bytes });
  }

  const tx = await db.transaction("write");
  try {
    for (const [index, file] of validatedFiles.entries()) {
      await tx.execute({
        sql: `INSERT INTO problem_statement_attachments
              (id, problem_statement_id, file_name, mime_type, file_size, file_data, display_order, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [file.id, id, file.fileName, file.mimeType, file.bytes.byteLength, file.bytes, Number(currentCount.rows[0].total) + index, now],
      });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }

  await writeProblemStatementAudit(access.admin.id, "upload_problem_statement_attachment", id, {
    attachmentCount: validatedFiles.length,
  });
  return NextResponse.json({
    success: true,
    attachments: validatedFiles.map(({ id: attachmentId, fileName, bytes }) => ({ id: attachmentId, fileName, fileSize: bytes.byteLength })),
  }, { status: 201 });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const { id } = await context.params;
  const attachmentId = request.nextUrl.searchParams.get("attachmentId");
  if (!attachmentId) return NextResponse.json({ error: "Attachment ID is required." }, { status: 400 });
  const db = getDb();
  const result = await db.execute({
    sql: "DELETE FROM problem_statement_attachments WHERE id = ? AND problem_statement_id = ?",
    args: [attachmentId, id],
  });
  if (!result.rowsAffected) return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  await writeProblemStatementAudit(access.admin.id, "delete_problem_statement_attachment", id, {});
  return NextResponse.json({ success: true });
}
