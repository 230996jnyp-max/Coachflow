import "server-only";
import { groqKeys, orderKeys, voiceKeys } from "./aiKeys";
import { isLocalTestMode } from "./db";
import { HttpError } from "./http";

/*
 * Speech to text for the voice assistant: OpenAI's Whisper large-v3, served by Groq (the same OpenAI-compatible API as the other AI
 * features). The phone records a few seconds of audio, this turns it into the words, and those words go to the voice assistant
 * exactly as if they had been typed. The recording is never stored and its contents are never logged.
 * Spare keys are tried first (GROQ_VOICE_KEYS or GROQ_KEY_2/3/4); the main keys only if no spare key works.
 */

export const WHISPER_MODEL = "whisper-large-v3";
const REAL_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
/** Local tests only: a stand-in Groq (full address) replaces the real one. */
const url = (): string => (isLocalTestMode() && process.env.GROQ_FAKE_AUDIO_URL) || REAL_URL;

/** Whisper is shown the words a command is likely to use, which makes it much better at exercise names and numbers. */
export const VOCAB_PROMPT =
  "CoachFlow voice commands. Log my weight 72.5. Start my workout. Finish my workout. What's my day look like? Who's next? How many credits do I have left? " +
  "Book Sarah for Tuesday 6pm. Move Ben to Thursday 7pm. Cancel Sarah's session. Deadlift, squat, bench press, overhead press, lat pulldown, lunges, " +
  "sets and reps, RPE, kilograms.";

export const whisperReady = (): boolean => voiceKeys().length > 0 || groqKeys().length > 0;

const coolUntil = new Map<string, number>();
let cursor = Math.floor(Math.random() * 1000);

export const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav", "audio/mp4": "mp4", "audio/flac": "flac", "audio/mpeg": "mp3" };

/** What kind of audio a file really is, from its first bytes (whatever the sender says it is). */
export function sniffAudio(b: Buffer): string | null {
  if (b.length < 12) return null;
  const four = b.subarray(0, 4).toString("latin1");
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (four === "OggS") return "audio/ogg";
  if (four === "RIFF" && b.subarray(8, 12).toString("latin1") === "WAVE") return "audio/wav";
  if (b.subarray(4, 8).toString("latin1") === "ftyp") return "audio/mp4";
  if (four === "fLaC") return "audio/flac";
  if (b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return null;
}

interface Segment {
  text?: string;
  no_speech_prob?: number;
  avg_logprob?: number;
  compression_ratio?: number;
}
interface Verbose {
  text?: string;
  segments?: Segment[];
}

/** What Whisper tends to "hear" in silence or noise. A command is never one of these. */
const PHANTOMS = new Set(["thank you", "thanks", "thank you for watching", "thanks for watching", "you", "bye", "bye bye", "okay", "ok", "so", "the end", "subtitles by the amaraorg community"]);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim();

/**
 * The words from Whisper's reply, without what it made up: segments it marks as silence (a high no-speech chance with low confidence),
 * runaway repetition, and the stock phrases it invents for empty audio. Empty string = nothing was said.
 */
export function cleanTranscript(j: Verbose): string {
  const segs = j.segments ?? [];
  let text: string;
  if (segs.length === 0) text = (j.text ?? "").trim();
  else {
    text = segs
      .filter((s) => !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -1.0) && !((s.no_speech_prob ?? 0) > 0.85) && !((s.compression_ratio ?? 0) > 2.4))
      .map((s) => (s.text ?? "").trim())
      .join(" ");
  }
  text = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!text || PHANTOMS.has(norm(text))) return "";
  return text.slice(0, 400);
}

/** One audio clip to words. Throws HttpError (503 not set up, 429 busy, 502 failed). */
export async function transcribe(audio: Buffer, mime: string): Promise<string> {
  const spare = voiceKeys();
  const main = groqKeys().filter((k) => !spare.includes(k));
  if (spare.length + main.length === 0) throw new HttpError(503, "Voice recognition isn't set up on this server.");
  const form = () => {
    const f = new FormData();
    f.append("file", new Blob([new Uint8Array(audio)], { type: mime }), `command.${EXT[mime] ?? "webm"}`);
    f.append("model", WHISPER_MODEL);
    f.append("language", "en");
    f.append("response_format", "verbose_json");
    f.append("temperature", "0");
    f.append("prompt", VOCAB_PROMPT);
    return f;
  };
  let sawRateLimit = false;
  for (const group of [spare, main]) {
    for (const key of orderKeys(group, coolUntil, Date.now(), cursor++)) {
      if ((coolUntil.get(key) ?? 0) > Date.now()) continue;
      let res: Response;
      try {
        res = await fetch(url(), { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form(), signal: AbortSignal.timeout(20_000) });
      } catch (e) {
        if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw new HttpError(504, "The voice service took too long. Please try again.");
        continue; // couldn't reach Groq with this key: try the next
      }
      if (res.ok) return cleanTranscript((await res.json().catch(() => ({}))) as Verbose);
      if (res.status === 429) {
        sawRateLimit = true;
        const wait = Number(res.headers.get("retry-after"));
        coolUntil.set(key, Date.now() + (wait > 0 ? Math.min(wait, 60) * 1000 : 20_000));
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        console.error("Whisper key rejected", res.status);
        coolUntil.set(key, Date.now() + 30 * 60_000);
        continue;
      }
      if (res.status >= 500) {
        coolUntil.set(key, Date.now() + 5_000);
        continue;
      }
      console.error("Whisper error", res.status);
      throw new HttpError(502, "The voice service couldn't read that recording.");
    }
  }
  throw new HttpError(sawRateLimit ? 429 : 503, sawRateLimit ? "The voice service is busy. Try again in a moment, or type the command." : "The voice service is unavailable right now.");
}
