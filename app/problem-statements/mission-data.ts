export type Mission = {
  id: string;
  missionNumber: string;
  title: string;
  track: string;
  shortDescription?: string;
  mapX?: number | null;
  mapY?: number | null;
  site?: MissionSite;
};

export type Briefing = {
  statement: Mission & {
    problemStatement: string;
    background?: string;
    objectives?: string;
    requirements?: string;
    constraints?: string;
    deliverables?: string;
  };
  attachments: { id: string; fileName: string; url: string }[];
};

export const briefingColumns = [
  [["The Challenge", "problemStatement"], ["Background", "background"], ["Objective", "objectives"], ["Expected Deliverables", "deliverables"]],
  [["Technical Requirements", "requirements"], ["Constraints", "constraints"]],
] as const;

export type MissionSite = { x: number; z: number; variant: number; location?: string; contact?: string };
