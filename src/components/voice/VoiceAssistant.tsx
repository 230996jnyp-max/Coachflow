"use client";

import { Mic, MicOff, Send } from "lucide-react";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card } from "@/components/ui";
import { SOLO_EXAMPLE_COMMANDS } from "@/lib/voice/parse";

/**
 * Voice assistant for people training on their own: a mic button, a typed box and the reply.
 *  - Mic: the browser's speech recognition (Chrome on desktop and Android). It does not work reliably in the iPhone app yet,
 *    so the typed box is always there.
 *  - Reply: shown on screen and read aloud with the browser's text to speech.
 * The words are POSTed to /api/voice-assistant, which answers from the signed-in person's own data. Nothing sensitive is kept here.
 */

interface VoiceResult {
  intent: string;
  reply: string;
  upgrade?: boolean;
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

const noSubscribe = () => () => {};

export function VoiceAssistant({ onChanged }: { onChanged?: () => void }) {
  const [listening, setListening] = useState(false);
  // Speech recognition exists only in some browsers; assume yes on the server, then ask the browser.
  const supported = useSyncExternalStore(noSubscribe, () => getRecognition() !== null, () => true);
  const [typed, setTyped] = useState("");
  const [heard, setHeard] = useState("");
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recRef = useRef<InstanceType<SpeechRecognitionType> | null>(null);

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

  const send = useCallback(
    async (transcript: string) => {
      const t = transcript.trim();
      if (!t || busy) return;
      setBusy(true);
      setError("");
      setHeard(t);
      setResult(null);
      try {
        const res = await fetch("/api/voice-assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: t }),
          credentials: "same-origin",
        });
        const json = (await res.json()) as VoiceResult & { error?: string };
        if (!res.ok) throw new Error(json.error || "The voice assistant could not run that.");
        setResult(json);
        speak(json.reply);
        // A workout was started, finished or a weight logged: let the page pick up the change.
        if (["start-workout", "finish-workout", "log-weight"].includes(json.intent)) onChanged?.();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setBusy(false);
      }
    },
    [busy, speak, onChanged],
  );

  const toggleMic = useCallback(() => {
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
      void send(e.results[0]?.[0]?.transcript ?? "");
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
  }, [listening, send]);

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={toggleMic} variant={listening ? "danger" : "secondary"} disabled={busy}>
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
          {listening ? "Listening… tap to stop" : "Voice assistant"}
        </Button>
        <span className="text-xs text-muted">
          {supported ? "Tap the mic and speak, or type a command below." : "Voice recognition isn't supported in this browser. Type a command below instead."}
        </span>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(typed);
          setTyped("");
        }}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={'Try: "Log my weight 72.5"'}
          aria-label="Type a voice command"
          maxLength={500}
          className="min-w-0 flex-1 rounded-xl border border-line bg-field px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={busy || !typed.trim()}>
          <Send size={14} /> Send
        </Button>
      </form>

      <details className="text-xs text-muted">
        <summary className="cursor-pointer font-semibold">Example commands</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {SOLO_EXAMPLE_COMMANDS.map((c) => (
            <li key={c}>
              <button type="button" className="underline" onClick={() => void send(c)}>
                {c}
              </button>
            </li>
          ))}
        </ul>
      </details>

      {busy && <p className="text-sm text-muted">Working on it…</p>}
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      {heard && (
        <p className="text-sm">
          <span className="font-semibold">Heard:</span> “{heard}”
        </p>
      )}
      {result && (
        <p className="text-sm">
          <span className="font-semibold">Assistant:</span> {result.reply}
        </p>
      )}
    </Card>
  );
}
