import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireProblemStatementAdmin, writeProblemStatementAudit } from "@/lib/problem-statements-auth";

export async function PUT(request: NextRequest) {
  const access = await requireProblemStatementAdmin();
  if (access.error) return access.error;
  const body = await request.json().catch(() => null);
  const ids = body?.orderedIds;
  if (!Array.isArray(ids) || ids.length > 250 || ids.some((id: unknown) => typeof id !== "string") || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "A unique orderedIds list is required." }, { status: 400 });
  }

  const db = getDb();
  const current = await db.execute("SELECT id FROM problem_statements ORDER BY position, mission_number");
  const currentIds = current.rows.map((row) => String(row.id));
  if (currentIds.length !== ids.length || currentIds.some((id) => !ids.includes(id))) {
    return NextResponse.json({ error: "The list changed. Refresh before reordering." }, { status: 409 });
  }

  const tx = await db.transaction("write");
  try {
    for (const [position, id] of (ids as string[]).entries()) {
      await tx.execute({ sql: "UPDATE problem_statements SET position = ?, updated_at = ? WHERE id = ?", args: [position, new Date().toISOString(), id] });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }

  await writeProblemStatementAudit(access.admin.id, "reorder_problem_statements", "collection", { count: ids.length });
  return NextResponse.json({ success: true });
}
