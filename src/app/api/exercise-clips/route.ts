import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { clipsFor } from "@/lib/server/exerciseClips";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — the exercise clips this person may watch: a coach's own, or their coach's for a client. */
export const GET = route(async () => {
  const me = await requireUser();
  return NextResponse.json({ clips: await clipsFor(me) });
});
