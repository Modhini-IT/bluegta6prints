import { getDb } from "@/lib/db";
import TrackLoadout, { type WheelTrack } from "./TrackLoadout";

const tracks = [
  { key: "A", title: "Autonomous AI & Systems", label: "Autonomy", description: "Explore how AI agents and autonomous systems make decisions and carry out tasks.", aliases: [] },
  { key: "B", title: "Decentralized Infrastructure", label: "Infrastructure", description: "Explore infrastructure that distributes control and coordination across multiple participants.", aliases: ["Decentralised Infrastructure"] },
  { key: "C", title: "Sustainable Urban Tech", label: "Urban tech", description: "Explore technology that helps cities use resources more efficiently and serve residents sustainably.", aliases: [] },
  { key: "D", title: "Internet of Things (IoT)", label: "IoT", description: "Connect sensors, devices and software to collect data and act on what happens in the physical world.", proposed: true, aliases: ["Internet of Things", "IoT"] },
  { key: "E", title: "Agentic AI / Generative AI", label: "GenAI", description: "Explore agents that plan and use tools, or generative systems that produce useful responses and content.", proposed: true, aliases: ["Agentic AI", "Generative AI", "Agentic AI / GenAI", "GenAI"] },
  { key: "F", title: "Open Innovation", label: "Open ideas", description: "Define a problem worth solving and develop a working prototype in a domain of your choice.", proposed: true, aliases: [] },
] as const;

function normalizeTrack(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export default async function CompetitionTracks() {
  const published = await getDb().execute(
    `SELECT id, title, track FROM problem_statements
      WHERE status = 'published'
      ORDER BY position ASC, mission_number COLLATE NOCASE ASC`,
  );

  const loadout: WheelTrack[] = tracks.map(({ aliases, ...track }) => {
    const codes = "proposed" in track ? [] : [track.key, `Track ${track.key}`];
    const labels = new Set([track.title, ...codes, ...aliases].map(normalizeTrack));
    return {
      ...track,
      challenges: published.rows
        .filter((row) => labels.has(normalizeTrack(String(row.track))))
        .map((row) => ({ id: String(row.id), title: String(row.title) })),
    };
  });

  return <TrackLoadout tracks={loadout} />;
}
