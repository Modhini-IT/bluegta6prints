import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { rowToProblemStatement } from "@/lib/problem-statements";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getDb().execute(
    `SELECT * FROM problem_statements
     WHERE status = 'published'
     ORDER BY position ASC, mission_number COLLATE NOCASE ASC`
  );
  return NextResponse.json({
    statements: result.rows.map((row) => {
      const statement = rowToProblemStatement(row as Record<string, unknown>);
      return {
        id: statement.id,
        missionNumber: statement.missionNumber,
        title: statement.title,
        track: statement.track,
        shortDescription: statement.shortDescription,
        position: statement.position,
        mapX: statement.mapX,
        mapY: statement.mapY,
        submissionCount: 0,
      };
    }),
  });
}
