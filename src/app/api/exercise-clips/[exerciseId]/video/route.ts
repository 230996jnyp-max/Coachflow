import { requireUser } from "@/lib/server/auth";
import { cleanExerciseId, clipFile } from "@/lib/server/exerciseClips";
import { badRequest, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ exerciseId: string }> };

/** GET ?owner=<coach id> — the clip's video, for the coach who made it and that coach's clients only. Supports Range (phones need it to play). */
export const GET = route<Ctx>(async (req, ctx) => {
  const me = await requireUser();
  const exerciseId = cleanExerciseId((await ctx.params).exerciseId);
  const owner = new URL(req.url).searchParams.get("owner") ?? "";
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(owner)) throw badRequest("Missing coach.");
  const { row, bytes } = await clipFile(me, owner, exerciseId);
  const total = bytes.length;
  const base = { "Content-Type": row.mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : total - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : total - 1;
    start = Math.max(0, start);
    end = Math.min(total - 1, end);
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${total}` } });
    const part = bytes.subarray(start, end + 1);
    return new Response(new Uint8Array(part), { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(part.length) } });
  }
  return new Response(new Uint8Array(bytes), { status: 200, headers: { ...base, "Content-Length": String(total) } });
});
