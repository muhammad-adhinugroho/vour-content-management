import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";

export function mediaResponse(file: string, type: string, range?: string) {
  const { size } = statSync(file);
  let start = 0,
    end = size - 1;
  const headers = new Headers({ "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" });
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0);
      if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    }
    if (!match || start > end)
      return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  const body = size ? (Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream) : null;
  return new Response(body, { status: range ? 206 : 200, headers });
}
