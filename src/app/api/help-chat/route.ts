import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { answerHelp, audiencesOf, cleanTurns } from "@/lib/server/helpChat";
import { SUGGESTIONS } from "@/lib/helpKb";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";
import { hit, ipTag } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** GET — the starter questions for whoever is asking (a visitor or a signed-in person). */
export const GET = route(async () => {
  const auds = await audiencesOf(await currentUser());
  return NextResponse.json({ suggestions: SUGGESTIONS[auds.includes("gym") ? "gym" : auds[0]] ?? SUGGESTIONS.public });
});

/**
 * POST { messages: [{ role: "user" | "assistant", content }] } — ask the help assistant. Open to everyone, including people who can't log
 * in. Answers only from CoachFlow's own help notes; { reply, links, suggestions, mode }.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req, 12_000);
  const tag = ipTag(req);
  await hit(`helpchat:ip:${tag}`, 60, 3_600_000, "You've asked a lot of questions. Please try again in a little while, or contact support.");
  const turns = cleanTurns(body.messages);
  return NextResponse.json(await answerHelp(turns, await currentUser(), tag));
});
