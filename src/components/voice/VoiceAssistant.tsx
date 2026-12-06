"use client";

import { Check, Mic, MicOff, Send, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card } from "@/components/ui";
import { refreshBody, refreshSchedule, refreshTraining } from "@/lib/store";
import { COACH_EXAMPLE_COMMANDS, GYM_EXAMPLE_COMMANDS, SOLO_EXAMPLE_COMMANDS, TRAINEE_EXAMPLE_COMMANDS } from "@/lib/voice/parse";
import { money, type VoiceAccessView, type VoicePlanKind } from "@/lib/voicePlan";

/**
 * The voice assistant: a mic button, a typed box and the reply. One component for everyone; the server decides what each person can do.
 *  - Mic: tap once and speak. The phone records a few seconds, stops by itself when you go quiet, and the server turns it into words
 *    with Whisper large-v3 (so it works in every browser and in the iPhone app). Under-18s, or if that service isn't available, use the
 *    browser's own speech recognition (Chrome on desktop and Android) instead. The typed box is always there.
 *  - Reply: shown on screen and read aloud with the browser's text to speech.
 *  - Booking, moving and cancelling are read back with Confirm and Cancel buttons; nothing changes until Confirm is tapped.
 *  - Coaches and gym owners see what asking in their own words costs (S$10 a coach, S$30 a whole gym) and can buy or manage it here.
 * The words are POSTed to /api/voice-assistant, which answers from what the signed-in person may already see. Nothing sensitive is kept here.
 */

interface VoiceResult {
  intent: string;
  reply: string;
  upgrade?: boolean;
  changed?: boolean;
  failed?: boolean;
  confirm?: { action: string; summary: string; token: string };
}

type SpeechRecognitionType = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getRecognition(): SpeechRecognitionType | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return ((w.SpeechRecognition || w.webkitSpeechRecognition) as SpeechRecognitionType | undefined) ?? null;
}

/** Whether this browser can record the microphone to a file (needed for Whisper). */
function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}
/** The best recording format this browser offers (Chrome and Firefox: webm; Safari and the iPhone app: mp4). */
function recorderMime(): string | undefined {
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) if (MediaRecorder.isTypeSupported(m)) return m;
  return undefined;
}
/** A take ends after this long, or this long after the person stops talking. */
const MAX_TAKE_MS = 12_000;
const QUIET_END_MS = 1_200;
const NO_SPEECH_MS = 6_000;
const SPEECH_LEVEL = 0.02;

const noSubscribe = () => () => {};
/** Back from Stripe checkout ("?voice=success"). */
const backFromCheckout = () => new URLSearchParams(window.location.search).get("voice") === "success";

function examplesFor(access: VoiceAccessView | null): string[] {
  if (!access) return [];
  if (access.speaker === "solo") return SOLO_EXAMPLE_COMMANDS;
  if (access.speaker === "client") return TRAINEE_EXAMPLE_COMMANDS;
  const g = access.gym;
  return [...COACH_EXAMPLE_COMMANDS, ...(g ? GYM_EXAMPLE_COMMANDS.filter((e) => g[e.needs]).map((e) => e.text) : [])];
}

const PLACEHOLDER: Record<VoiceAccessView["speaker"], string> = {
  solo: 'Try: "Log my weight 72.5"',
  client: 'Try: "How many credits do I have left?"',
  coach: 'Try: "Who’s next?"',
};

export function VoiceAssistant({ onChanged }: { onChanged?: () => void }) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  // How the mic works here: "whisper" (record, then the server transcribes), "browser" (the browser's own recognition), or neither.
  const [stt, setStt] = useState<"checking" | "whisper" | "browser" | "none">("checking");
  const takeRef = useRef<{ stop: (reason: "manual" | "quiet" | "max" | "silent") => void } | null>(null);
  // Speech recognition exists only in some browsers; assume yes on the server, then ask the browser.
  const browserSupported = useSyncExternalStore(noSubscribe, () => getRecognition() !== null, () => true);
  const supported = stt === "whisper" || browserSupported;
  const justBought = useSyncExternalStore(noSubscribe, backFromCheckout, () => false);
  const [access, setAccess] = useState<VoiceAccessView | null>(null);
  const [typed, setTyped] = useState("");
  const [heard, setHeard] = useState("");
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recRef = useRef<InstanceType<SpeechRecognitionType> | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/voice-plan", { credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<VoiceAccessView>) : null))
      .then((v) => {
        if (live && v) setAccess(v);
      })
      .catch(() => {
        // The assistant still works without this; only the examples and the plan card need it.
      });
    return () => {
      live = false;
    };
  }, []);

  // Can this person use Whisper? (The server says no for under-18s and when it isn't set up; the browser must be able to record.)
  useEffect(() => {
    let live = true;
    const fallback = () => (getRecognition() ? "browser" : "none");
    if (!canRecord()) {
      const t = setTimeout(() => setStt(fallback()), 0);
      return () => clearTimeout(t);
    }
    fetch("/api/voice-assistant/transcribe", { credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<{ available?: boolean }>) : null))
      .then((v) => live && setStt(v?.available ? "whisper" : fallback()))
      .catch(() => live && setStt(fallback()));
    return () => {
      live = false;
      takeRef.current?.stop("manual");
    };
  }, []);

  const speak = useCallback((text: string) => {
    try {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-SG";
      window.speechSynthesis.speak(u);
    } catch {
      // Reading aloud is a nicety; the reply is always shown on screen.
    }
  }, []);

  const post = useCallback(
    async (payload: { transcript: string } | { confirm: string }) => {
      if (busy) return;
      setBusy(true);
      setError("");
      setResult(null);
      try {
        const res = await fetch("/api/voice-assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "same-origin",
        });
        const json = (await res.json()) as VoiceResult & { error?: string };
        if (!res.ok) throw new Error(json.error || "The voice assistant could not run that.");
        setResult(json);
        speak(json.confirm ? `${json.confirm.summary} Tap Confirm to go ahead.` : json.reply);
        // Something changed (a workout, a weight, a booking): let the page pick it up.
        if (json.changed) {
          void Promise.allSettled([refreshSchedule(), refreshTraining(), refreshBody()]);
          onChanged?.();
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setBusy(false);
      }
    },
    [busy, speak, onChanged],
  );

  const send = useCallback(
    (transcript: string) => {
      const t = transcript.trim();
      if (!t) return;
      setHeard(t);
      void post({ transcript: t });
    },
    [post],
  );

  /** Records one spoken command, then has the server turn it into words. */
  const recordWithWhisper = useCallback(async () => {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      setError("Microphone access was blocked. Allow the microphone for this site, or type a command instead.");
      return;
    }
    const mime = recorderMime();
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);

    // Level meter: ends the take when the person stops talking, and tells a silent take from a spoken one.
    let heardSpeech = false;
    let lastLoud = 0;
    let reason = "manual" as "manual" | "quiet" | "max" | "silent";
    const startedAt = Date.now();
    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        ctx = new AC();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        timer = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          const now = Date.now();
          if (Math.sqrt(sum / buf.length) > SPEECH_LEVEL) {
            heardSpeech = true;
            lastLoud = now;
          }
          if (heardSpeech && now - lastLoud > QUIET_END_MS) take.stop("quiet");
          else if (!heardSpeech && now - startedAt > NO_SPEECH_MS) take.stop("silent");
          else if (now - startedAt > MAX_TAKE_MS) take.stop("max");
        }, 100);
      }
    } catch {
      ctx = null; // no level meter: the take ends on a tap or after the maximum
    }
    const hardStop = setTimeout(() => take.stop("max"), MAX_TAKE_MS + 500);

    const take = {
      stop: (why: "manual" | "quiet" | "max" | "silent") => {
        if (recorder.state === "inactive") return;
        reason = why;
        recorder.stop();
      },
    };
    takeRef.current = take;
    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start();
    setListening(true);
    await finished;
    clearTimeout(hardStop);
    if (timer) clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    void ctx?.close().catch(() => undefined);
    takeRef.current = null;
    setListening(false);

    const blob = new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" });
    // Nothing was said (or the take was a stray tap): don't send it.
    if ((ctx && !heardSpeech) || blob.size < 1_500 || reason === "silent") {
      setError("I didn't hear anything. Tap the mic and try again, or type a command.");
      return;
    }
    setTranscribing(true);
    try {
      const fd = new FormData();
      fd.append("audio", blob, "command");
      const res = await fetch("/api/voice-assistant/transcribe", { method: "POST", body: fd, credentials: "same-origin" });
      const json = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string; code?: string };
      if (!res.ok) {
        // Whisper isn't available right now: use the browser's recognition from here on, if it has one.
        if (res.status === 503 || res.status === 403 || res.status === 502 || res.status === 504) setStt(getRecognition() ? "browser" : "none");
        throw new Error(json.error || "The voice service didn't answer. Type a command instead.");
      }
      const text = (json.transcript ?? "").trim();
      if (!text) setError("I didn't catch that. Tap the mic and try again, or type a command.");
      else send(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The voice service didn't answer. Type a command instead.");
    } finally {
      setTranscribing(false);
    }
  }, [send]);

  const toggleMic = useCallback(() => {
    if (stt === "whisper") {
      if (listening) takeRef.current?.stop("manual");
      else void recordWithWhisper();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) {
      setError("Voice recognition isn't supported in this browser. Type a command below instead.");
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    recRef.current = rec;
    rec.lang = "en-SG";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      setListening(false);
      send(e.results[0]?.[0]?.transcript ?? "");
    };
    rec.onerror = (e) => {
      setListening(false);
      setError(e.error === "not-allowed" ? "Microphone access was blocked. Allow the microphone for this site, or type a command instead." : `Microphone error: ${e.error}. You can type a command instead.`);
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
      setError("");
    } catch {
      setListening(false);
      setError("Could not start the microphone. Type a command instead.");
    }
  }, [stt, listening, send, recordWithWhisper]);

  const examples = examplesFor(access);
  const pending = result?.confirm;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={toggleMic} variant={listening ? "danger" : "secondary"} disabled={busy || transcribing || stt === "checking"}>
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
          {listening ? "Listening… tap to stop" : transcribing ? "Working out what you said…" : "Voice assistant"}
        </Button>
        <span className="text-xs text-muted">
          {supported ? "Tap the mic and speak, or type a command below." : "Voice recognition isn't supported in this browser. Type a command below instead."}
        </span>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(typed);
          setTyped("");
        }}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={PLACEHOLDER[access?.speaker ?? "solo"]}
          aria-label="Type a voice command"
          maxLength={500}
          className="min-w-0 flex-1 rounded-xl border border-line bg-field px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={busy || !typed.trim()}>
          <Send size={14} /> Send
        </Button>
      </form>

      {examples.length > 0 && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer font-semibold">Example commands</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {examples.map((c) => (
              <li key={c}>
                <button type="button" className="underline" onClick={() => send(c)}>
                  {c}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {busy && <p className="text-sm text-muted">Working on it…</p>}
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      {heard && (
        <p className="text-sm">
          <span className="font-semibold">Heard:</span> “{heard}”
        </p>
      )}
      {result && !pending && (
        <p className={result.failed ? "text-sm font-semibold text-danger" : "text-sm"}>
          <span className="font-semibold">Assistant:</span> {result.reply}
        </p>
      )}
      {pending && (
        <div className="space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-3" role="group" aria-label="Confirm this change">
          <p className="text-sm font-semibold">{pending.summary}</p>
          <p className="text-xs text-muted">Nothing changes until you tap Confirm.</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void post({ confirm: pending.token })} disabled={busy}>
              <Check size={14} /> Confirm
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setResult({ intent: "cancelled", reply: "OK, nothing was changed." });
                speak("OK, nothing was changed.");
              }}
            >
              <X size={14} /> Cancel
            </Button>
          </div>
        </div>
      )}

      {access?.speaker === "coach" && <VoicePlanStrip access={access} justBought={justBought} />}
    </Card>
  );
}

/** For coaches and gyms: whether asking in your own words is on, and the S$10 / S$30 plan to switch it on or manage it. */
function VoicePlanStrip({ access, justBought }: { access: VoiceAccessView; justBought: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const go = async (action: "checkout" | "portal", kind: VoicePlanKind) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/voice-plan", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action, kind }) });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || "That didn't work. Please try again.");
      window.location.assign(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
      setBusy(false);
    }
  };

  // Paid AI features are not switched on yet: everything here is free and there is nothing to buy.
  if (!access.enforced) return null;

  const via = access.claudeVia;
  const manage: VoicePlanKind | null = via === "gym" && access.gymPlan?.canManage && access.canBuy === null && access.gym?.money ? "GYM" : via === "coach" && access.coachPlan?.canManage ? "COACH" : null;
  const ending = via === "coach" ? access.coachPlan : via === "gym" ? access.gymPlan : null;

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-muted">
      <Sparkles size={14} className="text-accent" aria-hidden />
      {justBought && via === "none" && <span className="font-semibold text-ink">Thanks! AI is switching on; it can take a minute after payment.</span>}
      {via === "owner" && <span>Ask in your own words: on (app owner).</span>}
      {via === "gym" && <span>Ask in your own words: on, included in {access.gym?.name ?? "your gym"}&apos;s plan.</span>}
      {via === "coach" && (
        <span>
          Ask in your own words: on ({money(access.prices.COACH)} a month{ending?.cancelAtPeriodEnd && ending.periodEnd ? `, ends ${new Date(ending.periodEnd).toLocaleDateString("en-SG")}` : ""}).
        </span>
      )}
      {via === "none" && !justBought && access.canBuy === "COACH" && <span>The commands above are free. To ask in your own words too, add AI for {money(access.prices.COACH)} a month.</span>}
      {via === "none" && !justBought && access.canBuy === "GYM" && <span>The commands above are free. To ask in your own words, add AI for the whole gym (owner, admins and every coach) for {money(access.prices.GYM)} a month.</span>}
      {via === "none" && access.canBuy && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void go("checkout", access.canBuy!)}>
          Add AI · {money(access.prices[access.canBuy])}/mo
        </Button>
      )}
      {manage && (
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void go("portal", manage)}>
          Manage billing
        </Button>
      )}
      {error && <span className="w-full font-semibold text-danger">{error}</span>}
    </div>
  );
}
