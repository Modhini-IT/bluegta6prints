import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MASTER_PATH = path.join(process.cwd(), "public", "videos", "BLUEPRINTS27_1080p_seek.mp4");

function responseHeaders(size: number, start?: number, end?: number) {
  const range = start !== undefined && end !== undefined;
  return {
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Content-Type": "video/mp4",
    "Content-Length": String(range ? end - start + 1 : size),
    ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
  };
}

function handle(request: Request, headOnly = false) {
  const size = statSync(MASTER_PATH).size;
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!match) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2] || 0));
    const end = match[2] && match[1] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (!Number.isSafeInteger(start) || start < 0 || start >= size || end < start) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const headers = responseHeaders(size, start, end);
    if (headOnly) return new Response(null, { status: 206, headers });
    const stream = createReadStream(MASTER_PATH, { start, end });
    return new Response(Readable.toWeb(stream) as ReadableStream, { status: 206, headers });
  }
  const headers = responseHeaders(size);
  if (headOnly) return new Response(null, { status: 200, headers });
  const stream = createReadStream(MASTER_PATH);
  return new Response(Readable.toWeb(stream) as ReadableStream, { status: 200, headers });
}

export function GET(request: Request) {
  return handle(request);
}

export function HEAD(request: Request) {
  return handle(request, true);
}
