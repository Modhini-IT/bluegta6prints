import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireProblemStatementAdmin, writeProblemStatementAudit } from "@/lib/problem-statements-auth";
import { newProblemStatementId, parseProblemStatementInput, rowToProblemStatement, rowToProblemStatementAttachment } from "@/lib/problem-statements";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;

  const db = getDb();
  const statementsRes = await db.execute(
    "SELECT * FROM problem_statements ORDER BY position ASC, mission_number COLLATE NOCASE ASC"
  );
  const statements = statementsRes.rows.map((row) => rowToProblemStatement(row as Record<string, unknown>));
  const ids = statements.map((statement) => statement.id);
  const attachments = ids.length
    ? await db.execute({
        sql: `SELECT id, problem_statement_id, file_name, mime_type, file_size, display_order
              FROM problem_statement_attachments
              WHERE problem_statement_id IN (${ids.map(() => "?").join(",")})
              ORDER BY display_order ASC, created_at ASC`,
        args: ids,
      })
    : { rows: [] };

  const byStatement = new Map<string, ReturnType<typeof rowToProblemStatementAttachment>[]>();
  for (const row of attachments.rows) {
    const attachment = rowToProblemStatementAttachment(row as Record<string, unknown>);
    const statementId = String(row.problem_statement_id);
    byStatement.set(statementId, [...(byStatement.get(statementId) || []), attachment]);
  }

  return NextResponse.json({
    statements: statements.map((statement) => ({
      ...statement,
      submissionCount: 0,
      attachments: byStatement.get(statement.id) || [],
    })),
  });
}

export async function POST(request: NextRequest) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;

  let input;
  try {
    input = parseProblemStatementInput(await request.json());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid problem statement." }, { status: 400 });
  }

  const db = getDb();
  const id = newProblemStatementId();
  const now = new Date().toISOString();
  const positionRes = await db.execute("SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM problem_statements");
  const position = Number(positionRes.rows[0]?.next_position || 0);

  try {
    await db.execute({
      sql: `INSERT INTO problem_statements
            (id, mission_number, title, track, short_description, problem_statement, background, objectives,
             requirements, constraints, deliverables, status, position, created_by, created_at, updated_at, published_at,
             map_x, map_y)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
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
        position,
        access.admin.id,
        now,
        now,
        input.status === "published" ? now : null,
        input.mapX,
        input.mapY,
      ],
    });
  } catch (error) {
    if (String(error).includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "That mission number is already assigned." }, { status: 409 });
    }
    throw error;
  }

  await writeProblemStatementAudit(access.admin.id, "create_problem_statement", id, {
    missionNumber: input.missionNumber,
    status: input.status,
  });
  return NextResponse.json({ success: true, id }, { status: 201 });
}
