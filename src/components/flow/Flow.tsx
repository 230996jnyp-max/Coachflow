"use client";

import { Bot, Check, Ear, Keyboard, LifeBuoy, LoaderCircle, MessageCircleQuestion, Mic, Send, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlowPlanStrip, backFromCheckout } from "@/components/flow/FlowPlan";
import { canRecord, chime, getRecognition, listenOnce, speak, startTake, stopSpeaking, transcribeTake, useTabVisible, useWakeWord, wakeSupported } from "@/components/flow/speech";
import { HELP_OPEN_EVENT } from "@/components/help/OpenHelpButton";
import { flowPlacement, looksLikeHowTo } from "@/lib/flowRules";
import { api, refreshBody, refreshSchedule, refreshTraining, useCurrentUser } from "@/lib/store";
import { COACH_EXAMPLE_COMMANDS, GYM_EXAMPLE_COMMANDS, SOLO_EXAMPLE_COMMANDS, TRAINEE_EXAMPLE_COMMANDS } from "@/lib/voice/parse";
import type { VoiceAccessView } from "@/lib/voicePlan";

/*
 * Flow: one assistant for everything you'd ask CoachFlow, by typing or by voice.
 *  - Help questions ("how do I…?", "where is…?") are answered by the help chat from CoachFlow's own help notes, with links.
 *  - Commands and questions about your own data ("who's next?", "log my weight 72.5", "book Sarah for Tuesday 6pm") are answered by the
 *    voice assistant (/api/voice-assistant). Booking, moving and cancelling are read back and only happen when you tap Confirm.
 *  - On a phone the round mic button talks straight away (a long press opens the typed chat). On a computer the chat bubble has a mic
 *    in it. "Hey Flow" (opt-in, while CoachFlow is open) does the same hands-free.
 * What was said to the voice assistant is never sent to the help chat (it can contain clients' names); only help questions are.
 */

interface Link_ {
  label: string;
  href: string;
}
interface Confirm {
  summary: string;
  token: string;
  state: "pending" | "working" | "done" | "cancelled";
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  /** Where the answer came from. Only "help" messages are remembered or ever sent to the help chat. */
  src: "help" | "voice";
  links?: Link_[];
  confirm?: Confirm;
  failed?: boolean;
}
interface VoiceReply {
  reply: string;
  pass?: boolean;
  /** With pass: what to say if the help chat has no answer either (the free commands, and what the AI add-on would do). */
  fallback?: string;
  failed?: boolean;
  changed?: boolean;
  confirm?: { summary: string; token: string };
}

const KEY = "coachflow-help-chat";
const WAKE_KEY = "coachflow-hey-flow";
const WAKE_OK_KEY = "coachflow-hey-flow-ok";
const SPEAK_KEY = "coachflow-flow-speak";
const MAX_CHARS = 500;

const load = (): Msg[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").map((m) => ({ ...m, src: "help" as const })).slice(-30) : [];
  } catch {
    return [];
  }
};
/** Only the help chat's own messages are kept for a reload: what was said to the voice assistant never leaves the screen. */
const save = (m: Msg[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(m.filter((x) => x.src === "help").slice(-30).map(({ role, content, links }) => ({ role, content, links }))));
  } catch {
    /* private window: the chat simply isn't remembered */
  }
};
const flag = (k: string, fallback = false) => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
};
const setFlag = (k: string, on: boolean) => {
  try {
    localStorage.setItem(k, on ? "1" : "0");
  } catch {
    /* not remembered */
  }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function examplesFor(access: VoiceAccessView | null): string[] {
  if (!access) return [];
  if (access.speaker === "solo") return SOLO_EXAMPLE_COMMANDS;
  if (access.speaker === "client") return TRAINEE_EXAMPLE_COMMANDS;
  const g = access.gym;
  return [...COACH_EXAMPLE_COMMANDS, ...(g ? GYM_EXAMPLE_COMMANDS.filter((e) => g[e.needs]).map((e) => e.text) : [])];
}

type Phase = "idle" | "listening" | "transcribing";
type Stt = "whisper" | "browser" | "none";

export function Flow() {
  const path = usePathname();
  const user = useCurrentUser();
  const signedIn = !!user;
  const minor = !!user?.isMinor;
  const placement = flowPlacement(path);
  const visible = useTabVisible();

  const [view, setView] = useState<"closed" | "sheet" | "chat">("closed");
  const [dragY, setDragY] = useState(0);
  const drag = useRef<{ y: number; t: number } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starters, setStarters] = useState<string[]>([]);
  const [access, setAccess] = useState<VoiceAccessView | null>(null);
  const [wakeOn, setWakeOn] = useState(false);
  const [wakeNotice, setWakeNotice] = useState(false);
  const [speakOn, setSpeakOn] = useState(true);
  const [typing, setTyping] = useState(false);
  const [justBought] = useState(backFromCheckout);

  const msgsRef = useRef<Msg[]>([]);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const sttRef = useRef<Stt | null>(null);
  const takeRef = useRef<{ stop: () => void } | null>(null);
  /** Set when Flow is closed mid-take: whatever was recorded is dropped instead of being answered behind a closed panel. */
  const discardRef = useRef(false);
  const speakOnRef = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  const commit = useCallback((next: Msg[]) => {
    msgsRef.current = next;
    setMsgs(next);
    save(next);
  }, []);
  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  // What this device remembers (the chat for this tab, whether Hey Flow is on, whether replies are read aloud).
  useEffect(() => {
    const t = setTimeout(() => {
      const m = load();
      msgsRef.current = m;
      setMsgs(m);
      setWakeOn(flag(WAKE_KEY));
      const s = flag(SPEAK_KEY, true);
      speakOnRef.current = s;
      setSpeakOn(s);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const on = () => setView("chat");
    window.addEventListener(HELP_OPEN_EVENT, on);
    return () => window.removeEventListener(HELP_OPEN_EVENT, on);
  }, []);
  // Starter questions and, for someone signed in, the commands they can say (fetched when Flow first opens).
  const shown = view !== "closed";
  useEffect(() => {
    if (!shown) return;
    let alive = true;
    if (starters.length === 0) {
      void api<{ suggestions: string[] }>("/api/help-chat").then((r) => {
        if (alive && r.ok && r.data) setStarters(r.data.suggestions);
      });
    }
    if (signedIn && !access) {
      void api<VoiceAccessView>("/api/voice-plan").then((r) => {
        if (alive && r.ok && r.data) setAccess(r.data);
      });
    }
    return () => {
      alive = false;
    };
  }, [shown, signedIn, access, starters.length]);
  useEffect(() => {
    if (view === "chat") setTimeout(() => input.current?.focus(), 50);
  }, [view]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy, phase, view]);
  useEffect(() => {
    if (view === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        discardRef.current = true;
        takeRef.current?.stop();
        setView("closed");
        opener.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);
  // Signing out (or into another account) must not leave someone's answers on screen.
  const uid = user?.id ?? null;
  const lastUid = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (lastUid.current !== undefined && lastUid.current !== uid) {
      takeRef.current?.stop();
      stopSpeaking();
      msgsRef.current = [];
      const t = setTimeout(() => {
        setMsgs([]);
        setAccess(null);
        setView("closed");
        save([]);
      }, 0);
      lastUid.current = uid;
      return () => clearTimeout(t);
    }
    lastUid.current = uid;
  }, [uid]);

  /* ------------------------------ speaking ------------------------------ */

  const say = useCallback((words: string) => {
    if (!speakOnRef.current) return;
    setSpeaking(true);
    const guard = setTimeout(() => setSpeaking(false), 20_000);
    speak(words, () => {
      clearTimeout(guard);
      setSpeaking(false);
    });
  }, []);

  /* ------------------------------ asking ------------------------------ */

  const refreshAfterChange = () => void Promise.allSettled([refreshSchedule(), refreshTraining(), refreshBody()]);

  const ask = useCallback(
    async (q: string, spoken = false) => {
      const question = q.trim().slice(0, MAX_CHARS);
      if (!question || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      setText("");
      commit([...msgsRef.current, { role: "user", content: question, src: "help" }]);
      try {
        let reply: Msg | null = null;
        let changed = false;
        let fallback = "";
        // A command or a question about your own data goes to the voice assistant first; "how do I…" goes straight to the help chat.
        if (signedIn && !looksLikeHowTo(question)) {
          const r = await api<VoiceReply>("/api/voice-assistant", { body: { transcript: question, mode: "flow" } });
          if (r.ok && r.data?.pass && r.data.fallback) fallback = r.data.fallback;
          if (r.ok && r.data && !r.data.pass) {
            const d = r.data;
            reply = { role: "assistant", content: d.reply, src: "voice", ...(d.failed ? { failed: true } : {}), ...(d.confirm ? { confirm: { summary: d.confirm.summary, token: d.confirm.token, state: "pending" as const } } : {}) };
            changed = !!d.changed;
            // Keep what was said to the voice assistant out of the help chat's history.
            const all = msgsRef.current.slice();
            all[all.length - 1] = { ...all[all.length - 1], src: "voice" };
            commit(all);
          }
        }
        if (!reply) {
          const turns = msgsRef.current.filter((m) => m.src === "help").map((m) => ({ role: m.role, content: m.content })).slice(-10);
          const r = await api<{ reply: string; links: Link_[]; unanswered?: boolean }>("/api/help-chat", { body: { messages: turns } });
          if (!r.ok || !r.data) {
            setError(r.error ?? "I couldn't answer that just now. Please try again, or contact support.");
            return;
          }
          // Neither a command nor something the help notes cover: say what the voice assistant can do (and what the add-on would add)
          // rather than "I can only help with CoachFlow".
          reply = r.data.unanswered && fallback ? { role: "assistant", content: fallback, src: "voice" } : { role: "assistant", content: r.data.reply, src: "help", links: r.data.links };
        }
        commit([...msgsRef.current, reply]);
        if (changed) refreshAfterChange();
        if (spoken) say(reply.confirm ? `${reply.confirm.summary} Tap Confirm to go ahead.` : reply.content);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [signedIn, commit, say],
  );

  const setConfirm = (index: number, state: Confirm["state"]) => {
    const all = msgsRef.current.slice();
    const m = all[index];
    if (m?.confirm) all[index] = { ...m, confirm: { ...m.confirm, state } };
    commit(all);
  };
  const confirmChange = async (index: number) => {
    const m = msgsRef.current[index];
    if (!m?.confirm || m.confirm.state !== "pending" || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setConfirm(index, "working");
    const r = await api<{ reply: string; failed?: boolean; changed?: boolean }>("/api/voice-assistant", { body: { confirm: m.confirm.token } });
    busyRef.current = false;
    setBusy(false);
    if (!r.ok || !r.data) {
      setConfirm(index, "pending");
      setError(r.error ?? "That didn't work. Please try again.");
      return;
    }
    setConfirm(index, "done");
    commit([...msgsRef.current, { role: "assistant", content: r.data.reply, src: "voice", ...(r.data.failed ? { failed: true } : {}) }]);
    if (r.data.changed) refreshAfterChange();
    say(r.data.reply);
  };
  const cancelChange = (index: number) => {
    if (msgsRef.current[index]?.confirm?.state !== "pending") return;
    setConfirm(index, "cancelled");
    commit([...msgsRef.current, { role: "assistant", content: "OK, nothing was changed.", src: "voice" }]);
    say("OK, nothing was changed.");
  };

  /* ------------------------------ listening ------------------------------ */

  /** Whisper where the server has it (not for under-18s), otherwise the browser's own recognition. Checked once, when first needed. */
  const ensureStt = useCallback(async (): Promise<Stt> => {
    if (sttRef.current) return sttRef.current;
    const fallback: Stt = getRecognition() ? "browser" : "none";
    let mode: Stt = fallback;
    if (canRecord()) {
      const r = await api<{ available?: boolean }>("/api/voice-assistant/transcribe");
      if (r.ok && r.data?.available) mode = "whisper";
    }
    sttRef.current = mode;
    return mode;
  }, []);

  const startVoice = useCallback(
    async (fromWake = false) => {
      if (!signedIn || phaseRef.current !== "idle" || busyRef.current) return;
      stopSpeaking();
      setSpeaking(false);
      setError(null);
      setTyping(false);
      discardRef.current = false;
      setView((v) => (v === "closed" ? "sheet" : v));
      setPhaseBoth("listening"); // shown at once; the checks below take a moment the first time
      const mode = await ensureStt();
      if (fromWake) {
        chime();
        await sleep(350); // let the chime end so the microphone doesn't hear it
      }
      if (mode === "none") {
        setPhaseBoth("idle");
        setError("Voice recognition isn't supported in this browser. Type instead.");
        return;
      }
      if (mode === "whisper") {
        const take = startTake();
        takeRef.current = take;
        const r = await take.done;
        takeRef.current = null;
        if (discardRef.current) {
          setPhaseBoth("idle");
          return;
        }
        if (r.error === "blocked") {
          setPhaseBoth("idle");
          setError("Microphone access was blocked. Allow the microphone for this site, or type instead.");
          setWakeOn(false);
          setFlag(WAKE_KEY, false);
          return;
        }
        if (!r.blob || r.reason === "silent" || !r.heardSpeech || r.blob.size < 1_500) {
          setPhaseBoth("idle");
          setError("I didn't hear anything. Tap the mic and try again, or type.");
          return;
        }
        setPhaseBoth("transcribing");
        try {
          const words = await transcribeTake(r.blob);
          setPhaseBoth("idle");
          if (discardRef.current) return;
          if (!words) setError("I didn't catch that. Tap the mic and try again, or type.");
          else await ask(words, true);
        } catch (e) {
          setPhaseBoth("idle");
          // Whisper isn't available right now: the browser's recognition from here on, if there is one.
          if ((e as { fallback?: boolean }).fallback) sttRef.current = getRecognition() ? "browser" : "none";
          setError(e instanceof Error ? e.message : "The voice service didn't answer. Type instead.");
        }
        return;
      }
      const one = listenOnce();
      takeRef.current = { stop: one.stop };
      const heard = await one.done;
      takeRef.current = null;
      setPhaseBoth("idle");
      if (discardRef.current) return;
      if (heard.error === "not-allowed" || heard.error === "service-not-allowed") {
        setError("Microphone access was blocked. Allow the microphone for this site, or type instead.");
        setWakeOn(false);
        setFlag(WAKE_KEY, false);
      } else if (!heard.text.trim()) setError("I didn't hear anything. Tap the mic and try again, or type.");
      else await ask(heard.text, true);
    },
    [signedIn, ensureStt, ask, setPhaseBoth],
  );

  const stopListening = () => takeRef.current?.stop();

  /* ------------------------------ Hey Flow ------------------------------ */

  const wakeCan = signedIn && !minor && wakeSupported();
  const wakeActive = wakeOn && wakeCan && placement !== "none" && visible && phase === "idle" && !busy && !speaking;
  const onWake = useCallback(
    (rest: string) => {
      setView((v) => (v === "closed" ? "sheet" : v));
      // "Hey Flow, who's next?" in one breath: the words after the phrase are the command. Just "Hey Flow": Flow listens for it.
      if (rest.split(/\s+/).filter(Boolean).length >= 2) {
        chime();
        void ask(rest, true);
      } else void startVoice(true);
    },
    [ask, startVoice],
  );
  const wakeState = useWakeWord(wakeActive, onWake);
  const wakeListening = wakeOn && wakeState === "listening";
  useEffect(() => {
    if (wakeState !== "blocked") return;
    const t = setTimeout(() => {
      setWakeOn(false);
      setFlag(WAKE_KEY, false);
      setError("Microphone access was blocked, so Hey Flow is off. Allow the microphone for this site to use it.");
    }, 0);
    return () => clearTimeout(t);
  }, [wakeState]);

  const toggleWake = () => {
    if (wakeOn) {
      setWakeOn(false);
      setFlag(WAKE_KEY, false);
      return;
    }
    if (flag(WAKE_OK_KEY)) {
      setWakeOn(true);
      setFlag(WAKE_KEY, true);
    } else setWakeNotice(true);
  };
  const acceptWake = () => {
    setFlag(WAKE_OK_KEY, true);
    setFlag(WAKE_KEY, true);
    setWakeOn(true);
    setWakeNotice(false);
  };
  const toggleSpeak = () => {
    const next = !speakOn;
    setSpeakOn(next);
    speakOnRef.current = next;
    setFlag(SPEAK_KEY, next);
    if (!next) {
      stopSpeaking();
      setSpeaking(false);
    }
  };

  const clear = () => {
    commit([]);
    setError(null);
  };

  if (placement === "none") return null;
  const hrefFor = (h: string) => (h === "/support" ? `/support?from=${encodeURIComponent(path)}` : h);
  const close = () => {
    discardRef.current = true;
    takeRef.current?.stop();
    setDragY(0);
    setView("closed");
  };
  // Phone: pull the chat sheet down to close it (more than about a quarter of its height, or a quick flick).
  const dragStart = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("button")) return;
    drag.current = { y: e.clientY, t: Date.now() };
  };
  const dragMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setDragY(Math.max(0, e.clientY - drag.current.y));
  };
  const dragEnd = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y;
    const fast = dy > 40 && Date.now() - drag.current.t < 250;
    drag.current = null;
    if (dy > 110 || fast) close();
    else setDragY(0);
  };
  const chips = signedIn ? [...examplesFor(access).slice(0, 4), ...starters.slice(0, 3)] : starters;
  const working = phase !== "idle" || busy;

  /* ------------------------------ pieces ------------------------------ */

  const wakeDot = wakeListening && <span aria-hidden className="absolute right-0.5 top-0.5 h-3 w-3 animate-pulse rounded-full bg-success ring-2 ring-bg" />;

  const renderMessage = (m: Msg, i: number) => (
    <div key={i} className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start gap-2"}>
      <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${m.role === "user" ? "rounded-br-md bg-accent text-on-accent" : m.failed ? "rounded-bl-md border border-danger/40 bg-danger/10 text-danger" : "rounded-bl-md bg-surface"}`}>{m.content}</div>
      {m.links && m.links.length > 0 && (
        <div className="flex max-w-[95%] flex-wrap gap-2">
          {m.links.map((l) => (
            <Link key={l.href} href={hrefFor(l.href)} onClick={close} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3 text-xs font-bold text-accent hover:bg-accent/20">
              {l.href === "/support" ? <LifeBuoy size={13} /> : null}
              {l.label}
            </Link>
          ))}
        </div>
      )}
      {m.confirm && m.confirm.state !== "cancelled" && (
        <div className="max-w-[95%] space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-3" role="group" aria-label="Confirm this change">
          <p className="text-sm font-semibold">{m.confirm.summary}</p>
          {m.confirm.state === "done" ? (
            <p className="text-xs text-muted">Confirmed.</p>
          ) : (
            <>
              <p className="text-xs text-muted">Nothing changes until you tap Confirm.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => void confirmChange(i)} disabled={busy || m.confirm.state !== "pending"} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent disabled:opacity-50">
                  <Check size={15} /> Confirm
                </button>
                <button type="button" onClick={() => cancelChange(i)} disabled={busy || m.confirm.state !== "pending"} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-field px-4 text-sm font-semibold disabled:opacity-50">
                  <X size={15} /> Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );

  const status = (
    <>
      {phase === "listening" && (
        <div className="flex items-center gap-2 text-sm font-semibold text-accent" role="status">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-accent" />
          </span>
          Listening… say it now
          <button type="button" onClick={stopListening} className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3 text-xs font-bold text-ink">
            <Square size={11} /> Done
          </button>
        </div>
      )}
      {phase === "transcribing" && (
        <div className="flex items-center gap-2 text-xs text-muted" role="status">
          <LoaderCircle size={14} className="animate-spin" /> Working out what you said…
        </div>
      )}
      {busy && phase === "idle" && (
        <div className="flex items-center gap-2 text-xs text-muted" role="status">
          <LoaderCircle size={14} className="animate-spin" /> On it…
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}{" "}
          {!signedIn && (
            <Link href={hrefFor("/support")} onClick={close} className="font-bold underline">
              Contact support
            </Link>
          )}
        </div>
      )}
    </>
  );

  const wakeNoticeEl = wakeNotice ? (
      <div className="space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-3 text-xs leading-snug" role="group" aria-label="About Hey Flow">
        <p className="text-sm font-bold">Turn on Hey Flow?</p>
        <p>
          While CoachFlow is open on screen, your browser listens for the words &ldquo;Hey Flow&rdquo;. Chrome sends that audio to Google&apos;s speech service to spot them. CoachFlow records and keeps nothing until you say it; then your command
          is turned into text by our speech service and answered. It doesn&apos;t work with the screen locked or the app closed, and you can turn it off any time.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={acceptWake} className="inline-flex min-h-10 items-center rounded-xl bg-accent px-4 text-sm font-bold text-on-accent">
            Turn on
          </button>
          <button type="button" onClick={() => setWakeNotice(false)} className="inline-flex min-h-10 items-center rounded-xl border border-line bg-field px-4 text-sm font-semibold">
            Not now
          </button>
        </div>
      </div>
  ) : null;

  const micButton = (className = "") => (
    <button
      type="button"
      onClick={() => (phase === "listening" ? stopListening() : void startVoice())}
      disabled={busy || phase === "transcribing"}
      aria-label={phase === "listening" ? "Stop listening" : "Talk to Flow"}
      className={`relative flex shrink-0 items-center justify-center rounded-xl disabled:opacity-50 ${phase === "listening" ? "bg-danger text-white" : "border border-line bg-field text-accent hover:border-accent"} ${className}`}
    >
      {phase === "listening" ? <Square size={16} /> : <Mic size={19} />}
    </button>
  );

  const submitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    void ask(text, false);
  };
  const inputRow = (autoFocus = false) => (
    <form onSubmit={submitTyped} className="flex gap-2">
      {signedIn && micButton("h-11 w-11")}
      <input
        ref={input}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_CHARS}
        placeholder={signedIn ? "Ask, or say what to do…" : "Type your question…"}
        aria-label="Ask Flow"
        className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-field px-3 text-sm outline-none focus:border-accent"
      />
      <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-50">
        <Send size={18} />
      </button>
    </form>
  );

  const lastExchange = (() => {
    const i = [...msgs].map((m) => m.role).lastIndexOf("user");
    return i < 0 ? [] : msgs.slice(i).map((m, k) => ({ m, i: i + k }));
  })();

  /* ------------------------------ render ------------------------------ */

  const FAB = "pb-safe fixed z-40 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg transition-transform hover:scale-105";
  const POS = "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 md:bottom-6 md:right-6";

  return (
    <>
      {view === "closed" && placement === "full" && (
        <>
          {/* A computer, or someone not signed in: the chat bubble (a signed-in person has the mic inside it). */}
          <button ref={opener} type="button" data-tour="flow" onClick={() => setView("chat")} aria-label="Open Flow, the help and voice assistant" className={`${FAB} ${POS} ${signedIn ? "hidden md:flex" : "flex"} h-12 w-12`}>
            {signedIn ? <Bot size={23} /> : <MessageCircleQuestion size={24} />}
            {wakeDot}
          </button>
          {/* A phone: one tap to talk, a long press for the typed chat. */}
          {signedIn && (
            <button
              type="button"
              aria-label="Talk to Flow (hold for the typed chat)"
              data-tour="flow"
              className={`${FAB} ${POS} flex h-14 w-14 select-none md:hidden`}
              onPointerDown={() => {
                longPressed.current = false;
                holdTimer.current = setTimeout(() => {
                  longPressed.current = true;
                  setView("chat");
                }, 550);
              }}
              onPointerUp={() => holdTimer.current && clearTimeout(holdTimer.current)}
              onPointerLeave={() => holdTimer.current && clearTimeout(holdTimer.current)}
              onPointerCancel={() => holdTimer.current && clearTimeout(holdTimer.current)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                if (longPressed.current) return;
                void startVoice();
              }}
            >
              <Mic size={26} />
              {wakeDot}
            </button>
          )}
        </>
      )}
      {view === "closed" && placement === "mic" && signedIn && (
        <button type="button" onClick={() => void startVoice()} aria-label="Talk to Flow" className={`${FAB} fixed bottom-[calc(8rem+env(safe-area-inset-bottom))] right-3 flex h-11 w-11`}>
          <Mic size={20} />
          {wakeDot}
        </button>
      )}

      {view === "sheet" && (
        <div role="dialog" aria-label="Flow" className="animate-fade-in fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 max-h-[70dvh] space-y-3 overflow-y-auto rounded-2xl border border-line bg-bg p-3 shadow-2xl md:inset-x-auto md:bottom-6 md:right-6 md:w-96">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Bot size={18} />
            </span>
            <div className="min-w-0 flex-1 text-sm font-bold">Flow</div>
            <button type="button" onClick={() => setView("chat")} aria-label="Open the typed chat" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
              <MessageCircleQuestion size={18} />
            </button>
            <button type="button" onClick={close} aria-label="Close Flow" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
              <X size={20} />
            </button>
          </div>
          {lastExchange.map(({ m, i }) => (
            renderMessage(m, i)
          ))}
          {status}
          {wakeNoticeEl}
          {typing ? (
            inputRow(true)
          ) : (
            <div className="flex gap-2">
              <button type="button" onClick={() => (phase === "listening" ? stopListening() : void startVoice())} disabled={working && phase !== "listening"} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50 ${phase === "listening" ? "bg-danger text-white" : "bg-accent text-on-accent"}`}>
                <Mic size={18} /> {phase === "listening" ? "Stop" : "Talk again"}
              </button>
              <button type="button" onClick={() => setTyping(true)} aria-label="Type instead" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-field px-4 text-sm font-semibold">
                <Keyboard size={17} /> Type
              </button>
            </div>
          )}
        </div>
      )}

      {view === "chat" && (
        <>
        {/* Tap anywhere outside to close; the page stays visible behind it. */}
        <button type="button" tabIndex={-1} aria-hidden onClick={close} className="fixed inset-0 z-[49] cursor-default bg-black/20 md:bg-transparent" />
        <div
          role="dialog"
          aria-label="Flow: CoachFlow help and voice assistant"
          style={dragY > 0 ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
          className="animate-fade-in fixed inset-x-0 bottom-0 z-50 flex h-[48dvh] min-h-[320px] flex-col overflow-hidden rounded-t-2xl border-t border-line bg-bg shadow-2xl transition-transform md:inset-auto md:bottom-6 md:right-6 md:h-[26rem] md:min-h-0 md:w-[22rem] md:rounded-2xl md:border"
        >
          {/* Phone: drag this handle (or the header) down to close. */}
          <div
            className="flex touch-none justify-center bg-surface pb-0.5 pt-2 md:hidden"
            onPointerDown={dragStart}
            onPointerMove={dragMove}
            onPointerUp={dragEnd}
            onPointerCancel={dragEnd}
            aria-hidden
          >
            <span className="h-1.5 w-10 rounded-full bg-line" />
          </div>
          <div className="flex items-center gap-1 border-b border-line bg-surface px-3 py-2 md:py-2.5" onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
            <span className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Bot size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold leading-tight">Flow</div>
              <div className="truncate text-[11px] leading-tight text-muted">{wakeListening ? "Listening for “Hey Flow”" : signedIn ? "Ask it, or say it" : "Ask how to do something, or where to find it"}</div>
            </div>
            {signedIn && !minor && (
              <button
                type="button"
                onClick={toggleWake}
                disabled={!wakeSupported()}
                aria-pressed={wakeOn}
                aria-label={wakeSupported() ? (wakeOn ? "Turn off Hey Flow" : "Turn on Hey Flow") : "Hey Flow isn't available in this browser"}
                title={wakeSupported() ? "Hey Flow: say it while CoachFlow is open" : "Hey Flow works in Chrome on a computer or Android. On iPhone, tap the mic."}
                className={`relative flex h-11 w-11 items-center justify-center rounded-lg disabled:opacity-40 ${wakeOn ? "bg-accent/15 text-accent" : "text-muted hover:bg-field hover:text-ink"}`}
              >
                <Ear size={18} />
                {wakeDot}
              </button>
            )}
            {signedIn && (
              <button type="button" onClick={toggleSpeak} aria-pressed={speakOn} aria-label={speakOn ? "Stop reading answers aloud" : "Read answers aloud when I speak"} className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
                {speakOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
            )}
            {msgs.length > 0 && (
              <button type="button" onClick={clear} aria-label="Clear the conversation" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
                <Trash2 size={17} />
              </button>
            )}
            <button type="button" onClick={close} aria-label="Close Flow" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {msgs.length === 0 && (
              <div className="space-y-3">
                <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 text-sm">
                  {signedIn ? "Hi! I'm Flow. Ask me how to do something, or tell me what to do: type it, or tap the mic and say it." : "Hi! I'm CoachFlow's help assistant. What can I help you with?"}
                </div>
                <div className="flex flex-wrap gap-2">
                  {chips.map((s) => (
                    <button key={s} type="button" onClick={() => void ask(s)} className="min-h-9 rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs font-semibold hover:border-accent">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              renderMessage(m, i)
            ))}
            {status}
            {wakeNoticeEl}
            <div ref={end} />
          </div>

          <div className="pb-safe border-t border-line bg-surface px-3 pt-3">
            {access?.speaker === "coach" && <FlowPlanStrip access={access} justBought={justBought} />}
            <div className={access?.speaker === "coach" ? "pt-2" : ""}>
              {inputRow()}
            </div>
            <p className="px-1 pb-2 pt-1.5 text-[11px] leading-snug text-muted">
              Help answers come from CoachFlow&apos;s help notes and can be wrong. Never share a password or card number here.{" "}
              <Link href={hrefFor("/support")} onClick={close} className="font-semibold text-accent">
                Talk to a person
              </Link>
            </p>
          </div>
        </div>
        </>
      )}
    </>
  );
}
