import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import ImageMissionMap from "./ImageMissionMap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mission Map · BLUEPRINTS’27",
  description: "Explore the BLUEPRINTS’27 problem statements in an interactive coastal city.",
};

export default async function ProblemStatementsPage() {
  const { rows } = await getDb().execute(
    `SELECT id, mission_number, title, track
     FROM problem_statements WHERE status = 'published'
     ORDER BY position ASC, mission_number COLLATE NOCASE ASC`
  );
  return <ImageMissionMap published={rows.map((row) => ({
    id: String(row.id),
    missionNumber: String(row.mission_number),
    title: String(row.title),
    track: String(row.track),
  }))} />;
}
