"use client";

import { useEffect, useRef, useState } from "react";
import { splitWake } from "@/lib/flowRules";

/*
 * Speech for Flow, in the browser.
 *  - A "take": the phone or computer records one spoken command, stops by itself when the person goes quiet, and the server turns it into
 *    words with Whisper. (Whisper isn't used for under-18s, or when it isn't set up: the browser's own recognition is used instead.)
 *  - "Hey Flow": the browser's own recognition listens (only while CoachFlow is open and in front, and only when the person switched it
 *    on). Nothing is recorded or sent to CoachFlow until the wake phrase is heard.
 *  - Spoken replies: the browser's text to speech.
 */

/* ------------------------------ browser recognition ------------------------------ */

export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

export function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return ((w.SpeechRecognition || w.webkitSpeechRecognition) as RecognitionCtor | undefined) ?? null;
}

/** iPhone and iPad: the browser's continuous recognition is not reliable there, so "Hey Flow" isn't offered (the mic button works). */
function onApple(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Whether "Hey Flow" can work in this browser at all. */
export function wakeSupported(): boolean {
  return getRecognition() !== null && !onApple();
}

/** One spoken command with the browser's recognition. Resolves with the words ("" if none). */
export function listenOnce(): { done: Promise<{ text: string; error?: string }>; stop: () => void } {
  const Ctor = getRecognition();
  if (!Ctor) return { done: Promise.resolve({ text: "", error: "unsupported" }), stop: () => undefined };
  const rec = new Ctor();
  rec.lang = "en-SG";
  rec.interimResults = false;
  rec.continuous = false;
  let text = "";
  let error: string | undefined;
  const done = new Promise<{ text: string; error?: string }>((resolve) => {
    rec.onresult = (e) => {
      text = e.results[0]?.[0]?.transcript ?? "";
    };
    rec.onerror = (e) => {
      error = e.error;
    };
    rec.onend = () => resolve({ text, error });
    try {
      rec.start();
    } catch {
      resolve({ text: "", error: "start" });
    }
  });
  return { done, stop: () => { try { rec.stop(); } catch { /* already stopped */ } } };
}

/* ------------------------------ a recorded take (for Whisper) ------------------------------ */

export function canRecord(): boolean {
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

export type TakeEnd = "manual" | "quiet" | "max" | "silent";
export interface Take {
  stop: (why?: TakeEnd) => void;
  done: Promise<{ blob: Blob | null; heardSpeech: boolean; reason: TakeEnd; error?: "blocked" }>;
}

/** Records one spoken command and stops when the person goes quiet. Never throws: a blocked microphone comes back as error "blocked". */
export function startTake(): Take {
  let stopNow: (why: TakeEnd) => void = () => undefined;
  const done = (async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      return { blob: null, heardSpeech: false, reason: "manual" as TakeEnd, error: "blocked" as const };
    }
    const mime = recorderMime();
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    let reason: TakeEnd = "manual";
    let heardSpeech = false;
    let lastLoud = 0;
    const startedAt = Date.now();
    stopNow = (why) => {
      if (recorder.state === "inactive") return;
      reason = why;
      recorder.stop();
    };
    // Level meter: ends the take when the person stops talking, and tells a silent take from a spoken one.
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
          if (heardSpeech && now - lastLoud > QUIET_END_MS) stopNow("quiet");
          else if (!heardSpeech && now - startedAt > NO_SPEECH_MS) stopNow("silent");
          else if (now - startedAt > MAX_TAKE_MS) stopNow("max");
        }, 100);
      }
    } catch {
      ctx = null; // no level meter: the take ends on a tap or after the maximum
    }
    const hardStop = setTimeout(() => stopNow("max"), MAX_TAKE_MS + 500);
    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start();
    await finished;
    clearTimeout(hardStop);
    if (timer) clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    void ctx?.close().catch(() => undefined);
    const blob = new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" });
    // Without a level meter we can't tell speech from silence, so only a tiny blob counts as "nothing said".
    return { blob, heardSpeech: ctx ? heardSpeech : blob.size >= 1_500, reason };
  })();
  return { stop: (why = "manual") => stopNow(why), done };
}

/** Sends a take to the server's Whisper. Throws an Error with a sentence fit to show; `.fallback` means "use the browser's recognition". */
export async function transcribeTake(blob: Blob): Promise<string> {
  const fd = new FormData();
  fd.append("audio", blob, "command");
  let res: Response;
  try {
    res = await fetch("/api/voice-assistant/transcribe", { method: "POST", body: fd, credentials: "same-origin" });
  } catch {
    throw Object.assign(new Error("The voice service didn't answer. Type a command instead."), { fallback: true });
  }
  const json = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string };
  if (!res.ok) throw Object.assign(new Error(json.error || "The voice service didn't answer. Type a command instead."), { fallback: [502, 503, 504, 403].includes(res.status) });
  return (json.transcript ?? "").trim();
}

/* ------------------------------ speaking ------------------------------ */

export function speak(text: string, onEnd?: () => void): void {
  try {
    if (!("speechSynthesis" in window)) return onEnd?.();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-SG";
    u.onend = () => onEnd?.();
    u.onerror = () => onEnd?.();
    window.speechSynthesis.speak(u);
  } catch {
    onEnd?.(); // reading aloud is a nicety; the reply is always shown on screen
  }
}
export function stopSpeaking(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* nothing was speaking */
  }
}

/** A short rising chime so the person knows Flow heard the wake phrase. */
export function chime(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
    for (const [i, hz] of [660, 880].entries()) {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      o.connect(gain);
      o.start(ctx.currentTime + i * 0.1);
      o.stop(ctx.currentTime + i * 0.1 + 0.14);
    }
    setTimeout(() => void ctx.close().catch(() => undefined), 600);
  } catch {
    /* no sound is fine: the screen shows it too */
  }
}

/* ------------------------------ "Hey Flow" ------------------------------ */

export type WakeState = "off" | "listening" | "blocked" | "unsupported";

/**
 * Listens for "Hey Flow" while `active` is true (the person switched it on, CoachFlow is open and in front, and Flow isn't busy listening
 * to a command or speaking). `onWake` gets what was said after the phrase (often nothing). Browser recognition restarts itself, because
 * browsers end a listening session every minute or so.
 */
export function useWakeWord(active: boolean, onWake: (rest: string) => void): WakeState {
  const [state, setState] = useState<WakeState>("off");
  const wakeRef = useRef(onWake);
  useEffect(() => {
    wakeRef.current = onWake;
  });

  useEffect(() => {
    if (!active) {
      const t = setTimeout(() => setState("off"), 0);
      return () => clearTimeout(t);
    }
    const Ctor = getRecognition();
    if (!Ctor || !wakeSupported()) {
      const t = setTimeout(() => setState("unsupported"), 0);
      return () => clearTimeout(t);
    }
    let stopped = false;
    let rec: RecognitionLike | null = null;
    let restart: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    const begin = () => {
      if (stopped) return;
      const r = new Ctor();
      rec = r;
      r.lang = "en-SG";
      r.continuous = true;
      r.interimResults = false; // only finished phrases: "Hey Flow, who's next?" arrives whole
      r.onresult = (e) => {
        failures = 0;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          const w = splitWake(e.results[i][0]?.transcript ?? "");
          if (w.woke) {
            stopped = true;
            try { r.stop(); } catch { /* ended already */ }
            wakeRef.current(w.rest);
            return;
          }
        }
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          stopped = true;
          setState("blocked");
        } else if (e.error !== "no-speech" && e.error !== "aborted") failures++;
      };
      r.onend = () => {
        if (stopped) return;
        // Browsers end a session every minute or so: start again, slower if it keeps failing.
        restart = setTimeout(begin, Math.min(5_000, 250 + failures * 750));
      };
      try {
        r.start();
        setState("listening");
      } catch {
        failures++;
        restart = setTimeout(begin, 1_500);
      }
    };
    begin();
    return () => {
      stopped = true;
      if (restart) clearTimeout(restart);
      try { rec?.stop(); } catch { /* ended already */ }
    };
  }, [active]);

  return state;
}

/** True while this tab is open and in front: "Hey Flow" never listens in a background tab. */
export function useTabVisible(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    const t = setTimeout(on, 0);
    document.addEventListener("visibilitychange", on);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", on);
    };
  }, []);
  return visible;
}
