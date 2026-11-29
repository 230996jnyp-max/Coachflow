import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { CLIP_MAX_BYTES, cleanExerciseId, deleteClip, saveClip } from "@/lib/server/exerciseClips";
import { assertSameOrigin, HttpError, route } from "@/lib/server/http";
import { hit } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ exerciseId: string }> };

/**
 * PUT — a coach adds or replaces their clip for an exercise. The body is the video itself (already shrunk on the phone);
 * x-duration-ms says how long it runs and x-confirm-owner: yes says the coach owns it.
 */
export const PUT = route<Ctx>(async (req, ctx) => {
  assertSameOrigin(req);
  const me = await requireUser(["COACH", "OWNER"]);
  const exerciseId = cleanExerciseId((await ctx.params).exerciseId);
  await hit(`clip-put:${me.id}`, 60, 60 * 60_000, "That's a lot of videos in a short time. Please try again in a while.");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > CLIP_MAX_BYTES + 1024) throw new HttpError(413, `That video is too big. Clips can be up to ${CLIP_MAX_BYTES / 1e6} MB, so try a shorter one.`);
  const bytes = Buffer.from(await req.arrayBuffer());
  const out = await saveClip(me, exerciseId, bytes, Number(req.headers.get("x-duration-ms") ?? "0"), req.headers.get("x-confirm-owner") === "yes");
  return NextResponse.json({ ok: true, size: out.size });
});

/** DELETE — a coach removes their clip for an exercise. */
export const DELETE = route<Ctx>(async (req, ctx) => {
  assertSameOrigin(req);
  const me = await requireUser(["COACH", "OWNER"]);
  await deleteClip(me, cleanExerciseId((await ctx.params).exerciseId));
  return NextResponse.json({ ok: true });
});
