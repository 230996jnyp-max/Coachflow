import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { assertSameOrigin, badRequest, readJson, route } from "@/lib/server/http";
import { openVoicePortal, startVoiceCheckout, voiceAccess } from "@/lib/server/voicePlan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — what the signed-in person gets from the voice assistant, and what they could buy. */
export const GET = route(async () => {
  const me = await requireUser();
  return NextResponse.json(await voiceAccess(me));
});

/** POST { action: "checkout" | "portal", kind: "COACH" | "GYM" } — buy the AI part (S$10 a coach, S$30 a gym) or manage it. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req);
  const me = await requireUser();
  const origin = process.env.APP_URL || new URL(req.url).origin;
  if (body.action === "checkout") return NextResponse.json({ url: await startVoiceCheckout(me, body.kind, origin) });
  if (body.action === "portal") return NextResponse.json({ url: await openVoicePortal(me, body.kind, origin) });
  throw badRequest("Unknown action.");
});
