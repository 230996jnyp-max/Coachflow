import { NextResponse } from "next/server";
import { isMinorRow } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { assertSameOrigin, badRequest, HttpError, route } from "@/lib/server/http";
import { hit } from "@/lib/server/rateLimit";
import { sniffAudio, transcribe, whisperReady, WHISPER_MODEL } from "@/lib/server/whisper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** A few seconds of a spoken command is tens of kilobytes; this leaves room for a long take in a bulky format. */
const MAX_BYTES = 2_000_000;

/** GET — can this person talk to the assistant with Whisper? (Not for under-18s: they use the browser's own recognition.) */
export const GET = route(async () => {
  const me = await requireUser();
  return NextResponse.json({ available: whisperReady() && !isMinorRow(me), model: WHISPER_MODEL });
});

/**
 * POST multipart { audio } — a short recording of a spoken command; answers { transcript } (empty when nothing was said).
 * Signed-in people only. The recording is checked (size, real audio type), sent to Whisper and dropped: it is never stored.
 * Failures say { fallback: true } so the screen can switch to the browser's recognition or the typed box.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const me = await requireUser();
  if (isMinorRow(me)) throw new HttpError(403, "This feature isn't available for under-18s. Type a command instead.", "minor");
  if (!whisperReady()) throw new HttpError(503, "Voice recognition isn't set up on this server. Type a command instead.", "no_stt");
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES + 5_000) throw new HttpError(413, "That recording is too long. Keep it to a few seconds.");
  await hit(`stt:u:${me.id}`, 20, 60_000, "You're talking faster than I can listen. Wait a few seconds, or type the command.");
  await hit(`stt:d:${me.id}`, 400, 86_400_000, "You've used a lot of voice commands today. You can still type them.");
  await hit("stt:all", 1800, 86_400_000, "Voice recognition is very busy today. Please type the command.");
  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("audio");
  } catch {
    throw badRequest("Send the recording as form data.");
  }
  if (!file || typeof file === "string") throw badRequest("No recording was sent.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "That recording is too long. Keep it to a few seconds.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffAudio(bytes);
  if (!mime) throw badRequest("That isn't a usable audio recording.");
  const transcript = await transcribe(bytes, mime);
  return NextResponse.json({ transcript });
});
