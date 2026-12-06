"use client";

import { Bot, LifeBuoy, LoaderCircle, MessageCircleQuestion, Send, Trash2, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HELP_OPEN_EVENT } from "@/components/help/OpenHelpButton";
import { api } from "@/lib/store";

interface Link_ {
  label: string;
  href: string;
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  links?: Link_[];
}

const KEY = "coachflow-help-chat";
const MAX_CHARS = 500;
/** Screens where a floating bubble would get in the way (the workout logger, a client's pay link, the chat box in Messages). */
const HIDDEN_ON = ["/workout/", "/pay/", "/floor/", "/messages"];

const load = (): Msg[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-30) : [];
  } catch {
    return [];
  }
};
const save = (m: Msg[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(m.slice(-30)));
  } catch {
    /* private window: the chat simply isn't remembered */
  }
};

/**
 * The help chat: a bubble on every page that answers "how do I…?" and "where is…?" questions from CoachFlow's own help notes and links to
 * the right page. It can't see or change anyone's account; for that it hands over to the Support form.
 */
export function HelpChat() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starters, setStarters] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setMsgs(load()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(HELP_OPEN_EVENT, on);
    return () => window.removeEventListener(HELP_OPEN_EVENT, on);
  }, []);
  // Starter questions for whoever is asking (fetched when the chat opens with nothing in it yet).
  useEffect(() => {
    if (!open || msgs.length > 0 || starters.length > 0) return;
    let alive = true;
    void api<{ suggestions: string[] }>("/api/help-chat").then((r) => {
      if (alive && r.ok && r.data) setStarters(r.data.suggestions);
    });
    return () => {
      alive = false;
    };
  }, [open, msgs.length, starters.length]);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 50);
  }, [open]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        opener.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = useCallback(
    async (q: string) => {
      const question = q.trim().slice(0, MAX_CHARS);
      if (!question || busy) return;
      setError(null);
      const next: Msg[] = [...msgs, { role: "user", content: question }];
      setMsgs(next);
      save(next);
      setText("");
      setBusy(true);
      const r = await api<{ reply: string; links: Link_[] }>("/api/help-chat", { body: { messages: next.map((m) => ({ role: m.role, content: m.content })).slice(-10) } });
      setBusy(false);
      if (!r.ok || !r.data) {
        setError(r.error ?? "I couldn't answer that just now. Please try again, or contact support.");
        return;
      }
      const done: Msg[] = [...next, { role: "assistant", content: r.data.reply, links: r.data.links }];
      setMsgs(done);
      save(done);
    },
    [msgs, busy],
  );

  const clear = () => {
    setMsgs([]);
    setError(null);
    save([]);
  };

  if (HIDDEN_ON.some((p) => path.startsWith(p))) return null;
  const hrefFor = (h: string) => (h === "/support" ? `/support?from=${encodeURIComponent(path)}` : h);

  return (
    <>
      {!open && (
        <button
          ref={opener}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open help chat"
          className="pb-safe fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg transition-transform hover:scale-105 md:bottom-6 md:right-6"
        >
          <MessageCircleQuestion size={24} />
        </button>
      )}

      {open && (
        <div role="dialog" aria-label="CoachFlow help chat" className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-bg md:inset-auto md:bottom-6 md:right-6 md:h-[34rem] md:w-96 md:overflow-hidden md:rounded-2xl md:border md:border-line md:shadow-2xl">
          <div className="pt-safe flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Bot size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold leading-tight">CoachFlow help</div>
              <div className="text-[11px] leading-tight text-muted">Ask how to do something, or where to find it</div>
            </div>
            {msgs.length > 0 && (
              <button type="button" onClick={clear} aria-label="Clear the conversation" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
                <Trash2 size={17} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close help chat" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {msgs.length === 0 && (
              <div className="space-y-3">
                <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 text-sm">Hi! I&apos;m CoachFlow&apos;s help assistant. What can I help you with?</div>
                <div className="flex flex-wrap gap-2">
                  {starters.map((s) => (
                    <button key={s} type="button" onClick={() => void ask(s)} className="min-h-9 rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs font-semibold hover:border-accent">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start gap-2"}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${m.role === "user" ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface"}`}>{m.content}</div>
                {m.links && m.links.length > 0 && (
                  <div className="flex max-w-[95%] flex-wrap gap-2">
                    {m.links.map((l) => (
                      <Link key={l.href} href={hrefFor(l.href)} onClick={() => setOpen(false)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3 text-xs font-bold text-accent hover:bg-accent/20">
                        {l.href === "/support" ? <LifeBuoy size={13} /> : null}
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-muted" role="status">
                <LoaderCircle size={14} className="animate-spin" /> Looking that up…
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
                {error}{" "}
                <Link href={hrefFor("/support")} onClick={() => setOpen(false)} className="font-bold underline">
                  Contact support
                </Link>
              </div>
            )}
            <div ref={end} />
          </div>

          <div className="pb-safe border-t border-line bg-surface px-3 pt-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(text);
              }}
              className="flex gap-2"
            >
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MAX_CHARS}
                placeholder="Type your question…"
                aria-label="Your question"
                className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-field px-3 text-sm outline-none focus:border-accent"
              />
              <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-50">
                <Send size={18} />
              </button>
            </form>
            <p className="px-1 pb-2 pt-1.5 text-[11px] leading-snug text-muted">
              Answers come from CoachFlow&apos;s help notes and can be wrong. Never share a password or card number here.{" "}
              <Link href={hrefFor("/support")} onClick={() => setOpen(false)} className="font-semibold text-accent">
                Talk to a person
              </Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
