import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireProblemStatementAdmin, writeProblemStatementAudit } from "@/lib/problem-statements-auth";
import { parseProblemStatementInput } from "@/lib/problem-statements";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, context: RouteContext) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const { id } = await context.params;
  let input;
  try {
    input = parseProblemStatementInput(await request.json());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid problem statement." }, { status: 400 });
  }

  const db = getDb();
  const existing = await db.execute({ sql: "SELECT status FROM problem_statements WHERE id = ?", args: [id] });
  if (!existing.rows.length) return NextResponse.json({ error: "Problem statement not found." }, { status: 404 });

  const now = new Date().toISOString();
  try {
    await db.execute({
      sql: `UPDATE problem_statements SET mission_number = ?, title = ?, track = ?, short_description = ?,
            problem_statement = ?, background = ?, objectives = ?, requirements = ?, constraints = ?, deliverables = ?,
            status = ?, updated_at = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END,
            map_x = ?, map_y = ?
            WHERE id = ?`,
      args: [
        input.missionNumber,
        input.title,
        input.track,
        input.shortDescription,
        input.problemStatement,
        input.background,
        input.objectives,
        input.requirements,
        input.constraints,
        input.deliverables,
        input.status,
        now,
        input.status,
        now,
        input.mapX,
        input.mapY,
        id,
      ],
    });
  } catch (error) {
    if (String(error).includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "That mission number is already assigned." }, { status: 409 });
    }
    throw error;
  }

  const previousStatus = String(existing.rows[0].status);
  const action = previousStatus === input.status
    ? "update_problem_statement"
    : input.status === "published"
      ? "publish_problem_statement"
      : input.status === "unpublished"
        ? "unpublish_problem_statement"
        : "save_problem_statement_draft";
  await writeProblemStatementAudit(access.admin.id, action, id, {
    missionNumber: input.missionNumber,
    status: input.status,
  });
  return NextResponse.json({ success: true, id });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const { id } = await context.params;
  const db = getDb();
  const existing = await db.execute({ sql: "SELECT mission_number, title FROM problem_statements WHERE id = ?", args: [id] });
  if (!existing.rows.length) return NextResponse.json({ error: "Problem statement not found." }, { status: 404 });

  const tx = await db.transaction("write");
  try {
    await tx.execute({ sql: "DELETE FROM problem_statement_attachments WHERE problem_statement_id = ?", args: [id] });
    await tx.execute({ sql: "DELETE FROM problem_statements WHERE id = ?", args: [id] });
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }

  await writeProblemStatementAudit(access.admin.id, "delete_problem_statement", id, {
    missionNumber: String(existing.rows[0].mission_number),
    title: String(existing.rows[0].title),
  });
  return NextResponse.json({ success: true });
}
