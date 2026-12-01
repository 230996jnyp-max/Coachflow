"use client";

import { Check, Mic, MicOff, Send, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card } from "@/components/ui";
import { refreshBody, refreshSchedule, refreshTraining } from "@/lib/store";
import { COACH_EXAMPLE_COMMANDS, GYM_EXAMPLE_COMMANDS, SOLO_EXAMPLE_COMMANDS, TRAINEE_EXAMPLE_COMMANDS } from "@/lib/voice/parse";
import { money, type VoiceAccessView, type VoicePlanKind } from "@/lib/voicePlan";

/**
 * The voice assistant: a mic button, a typed box and the reply. One component for everyone; the server decides what each person can do.
 *  - Mic: the browser's speech recognition (Chrome on desktop and Android). It does not work reliably in the iPhone app yet,
 *    so the typed box is always there.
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
  // Speech recognition exists only in some browsers; assume yes on the server, then ask the browser.
  const supported = useSyncExternalStore(noSubscribe, () => getRecognition() !== null, () => true);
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
  }, [listening, send]);

  const examples = examplesFor(access);
  const pending = result?.confirm;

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
