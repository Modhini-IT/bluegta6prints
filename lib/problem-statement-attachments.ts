import { NextResponse } from "next/server";

export function attachmentDownload(row: Record<string, unknown>, cacheControl = "private, no-store") {
  const name = String(row.file_name);
  const storedData = row.file_data;
  const bytes = storedData instanceof ArrayBuffer
    ? new Uint8Array(storedData)
    : storedData instanceof Uint8Array
      ? new Uint8Array(storedData)
      : new Uint8Array();
  const encodedName = encodeURIComponent(name).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": String(row.mime_type),
      "Content-Disposition": `attachment; filename="document"; filename*=UTF-8''${encodedName}`,
      "Content-Length": String(bytes.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": cacheControl,
    },
  });
}
