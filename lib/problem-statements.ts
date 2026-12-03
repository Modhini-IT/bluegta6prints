import crypto from "node:crypto";

export const problemStatementStatuses = ["draft", "published", "unpublished"] as const;
export type ProblemStatementStatus = (typeof problemStatementStatuses)[number];

export const problemStatementFields = [
  "missionNumber",
  "title",
  "track",
  "shortDescription",
  "problemStatement",
  "background",
  "objectives",
  "requirements",
  "constraints",
  "deliverables",
] as const;

export type ProblemStatementInput = Record<(typeof problemStatementFields)[number], string> & {
  status: ProblemStatementStatus;
  mapX: number | null;
  mapY: number | null;
};

const limits: Record<(typeof problemStatementFields)[number], number> = {
  missionNumber: 32,
  title: 180,
  track: 100,
  shortDescription: 2000,
  problemStatement: 50000,
  background: 20000,
  objectives: 20000,
  requirements: 20000,
  constraints: 20000,
  deliverables: 20000,
};

export function parseProblemStatementInput(value: unknown): ProblemStatementInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A problem statement object is required.");
  }

  const source = value as Record<string, unknown>;
  const input = {} as ProblemStatementInput;
  for (const field of problemStatementFields) {
    const raw = source[field];
    if (raw !== undefined && typeof raw !== "string") {
      throw new Error(`${field} must be text.`);
    }
    const text = typeof raw === "string" ? raw.trim() : "";
    if (text.length > limits[field]) {
      throw new Error(`${field} exceeds the ${limits[field]} character limit.`);
    }
    input[field] = text;
  }

  for (const required of ["missionNumber", "title", "track", "shortDescription", "problemStatement"] as const) {
    if (!input[required]) throw new Error(`${required} is required.`);
  }

  const status = source.status ?? "draft";
  if (!problemStatementStatuses.includes(status as ProblemStatementStatus)) {
    throw new Error("Status must be draft, published, or unpublished.");
  }
  input.status = status as ProblemStatementStatus;

  const parseCoordinate = (key: "mapX" | "mapY") => {
    const raw = source[key];
    if (raw === undefined || raw === null || raw === "") return null;
    const coordinate = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
    if (!Number.isFinite(coordinate) || coordinate < 0 || coordinate > 100) {
      throw new Error(`${key} must be a percentage from 0 to 100.`);
    }
    return coordinate;
  };
  input.mapX = parseCoordinate("mapX");
  input.mapY = parseCoordinate("mapY");
  if ((input.mapX === null) !== (input.mapY === null)) {
    throw new Error("Both map coordinates must be provided together.");
  }
  return input;
}

export function newProblemStatementId(): string {
  return `mission_${crypto.randomUUID()}`;
}

export function newProblemStatementAttachmentId(): string {
  return `psa_${crypto.randomUUID()}`;
}

export function safeAttachmentName(name: string): string {
  const baseName = name.replace(/\\/g, "/").split("/").pop() || "attachment";
  const safe = baseName
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 180);
  return safe || "attachment";
}

export function validateDocumentBytes(name: string, bytes: Uint8Array): string | null {
  const extension = name.toLowerCase().split(".").pop();
  const isPdf = extension === "pdf" && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  const isDoc =
    extension === "doc" &&
    bytes.length >= 8 &&
    bytes.slice(0, 8).every((byte, index) => byte === [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1][index]);
  const isDocx = extension === "docx" && bytes[0] === 0x50 && bytes[1] === 0x4b;

  if (isPdf) return "application/pdf";
  if (isDoc) return "application/msword";
  if (isDocx) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

export function rowToProblemStatement(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    missionNumber: String(row.mission_number),
    title: String(row.title),
    track: String(row.track),
    shortDescription: String(row.short_description),
    problemStatement: String(row.problem_statement),
    background: String(row.background ?? ""),
    objectives: String(row.objectives ?? ""),
    requirements: String(row.requirements ?? ""),
    constraints: String(row.constraints ?? ""),
    deliverables: String(row.deliverables ?? ""),
    status: String(row.status) as ProblemStatementStatus,
    position: Number(row.position || 0),
    mapX: row.map_x === null || row.map_x === undefined ? null : Number(row.map_x),
    mapY: row.map_y === null || row.map_y === undefined ? null : Number(row.map_y),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

export function rowToProblemStatementAttachment(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    fileSize: Number(row.file_size),
    displayOrder: Number(row.display_order || 0),
    url: `/api/problem-statements/${encodeURIComponent(String(row.problem_statement_id))}/attachments/${encodeURIComponent(String(row.id))}`,
  };
}
