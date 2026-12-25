"use client";

import { format, parseISO } from "date-fns";
import { BadgeCheck, History } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Input, Modal, Notice, Toggle } from "@/components/ui";
import type { ExemptItem, ExemptSubjectKind } from "@/lib/exemptions";
import { api } from "@/lib/store";

/*
 * Admin > Users: "Payment exemptions" for a coach, a gym or a solo user. One switch per thing they'd pay for, with an optional
 * end date and a private note, and the history of every change. The rules are in lib/server/exemptions.ts.
 */

export interface ActiveExemption {
  subjectKind: ExemptSubjectKind;
  subjectId: string;
  item: ExemptItem;
  until: string | null;
}

interface ItemView {
  item: ExemptItem;
  name: string;
  detail: string;
  on: boolean;
  source: "admin" | "signup" | null;
  until: string | null;
  untilDay: string | null;
  note: string;
  setAt: string | null;
  paying: { periodEnd: string | null; stopping: boolean } | null;
  hint?: string;
}
interface LogView {
  id: string;
  item: ExemptItem;
  action: "on" | "changed" | "off" | "ended";
  until: string | null;
  note: string;
  by: string;
  at: string;
}
interface View {
  name: string;
  audience: "coach" | "gym" | "solo";
  items: ItemView[];
  log: LogView[];
}

const SHORT: Record<ExemptItem, string> = { plan: "Plan", voice: "Voice add-on", ai_trainer: "AI trainer", app: "App" };
const day = (iso: string) => format(parseISO(iso), "d MMM yyyy");
/** The last free day of an exemption (it ends at midnight after it). */
const lastDay = (iso: string) => format(new Date(parseISO(iso).getTime() - 1), "d MMM yyyy");

/** Green badges on a user's card: what is free for them through an exemption set here. */
export function ExemptBadges({ list }: { list: ActiveExemption[] }) {
  if (!list.length) return null;
  return (
    <>
      {list.map((x) => (
        <Badge key={x.item} className="border-success/30 bg-success/15 text-success" data-exempt-badge={x.item}>
          {SHORT[x.item]} free{x.until ? ` until ${format(new Date(parseISO(x.until).getTime() - 1), "d MMM")}` : ""}
        </Badge>
      ))}
    </>
  );
}

/** The "Payment exemptions" button and its window. */
export function ExemptionsButton({ kind, id, name, onChanged }: { kind: ExemptSubjectKind; id: string; name: string; onChanged: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} data-exemptions={id}>
        <BadgeCheck size={14} /> Payment exemptions
      </Button>
      {open && <ExemptionsModal kind={kind} id={id} name={name} onClose={() => setOpen(false)} onChanged={onChanged} />}
    </>
  );
}

function ExemptionsModal({ kind, id, name, onClose, onChanged }: { kind: ExemptSubjectKind; id: string; name: string; onClose: () => void; onChanged: (text: string) => void }) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "warn"; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const r = await api<View>(`/api/admin/exemptions/${kind}/${id}`);
      if (!alive) return;
      if (r.ok && r.data) setView(r.data);
      else setError(r.error ?? "Could not load their payments.");
    })();
    return () => {
      alive = false;
    };
  }, [kind, id]);

  const saved = useCallback(
    (v: View & { notes: string[]; on: boolean }, item: ItemView) => {
      setView(v);
      const text = `${item.name}: ${v.on ? "exempt from payment" : "back to the usual price"}. ${v.notes.join(" ")}`.trim();
      setMessage({ tone: v.notes.some((n) => /dashboard/.test(n)) ? "warn" : "success", text });
      onChanged(`${name} — ${text}`);
    },
    [name, onChanged],
  );

  return (
    <Modal open onClose={onClose} title={`Payment exemptions: ${name}`} wide>
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Switch on anything they shouldn&apos;t pay for, now or until a date. If they&apos;re paying for it already, their subscription stops at the end of the month
          they&apos;ve paid for (no refund, no further charges). When it ends they&apos;re back on the usual price, with a heads-up a week before.
        </p>
        {error && <Notice tone="warn">{error}</Notice>}
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {!view && !error && <p className="text-sm text-muted">Loading…</p>}
        {view?.items.map((it) => <ItemEditor key={it.item} kind={kind} id={id} it={it} onSaved={(v) => saved(v, it)} onError={(t) => setMessage({ tone: "warn", text: t })} />)}
        {view && <HistoryList log={view.log} items={view.items} />}
      </div>
    </Modal>
  );
}

function statusLine(it: ItemView): string {
  if (!it.on) return "Pays the usual price.";
  if (it.source === "signup") return "Free since they joined (no end date).";
  if (it.source === null) return "Always free.";
  return it.until ? `Free until ${lastDay(it.until)}.` : "Free, with no end date.";
}

function ItemEditor({ kind, id, it, onSaved, onError }: { kind: ExemptSubjectKind; id: string; it: ItemView; onSaved: (v: View & { notes: string[]; on: boolean }) => void; onError: (t: string) => void }) {
  const [on, setOn] = useState(it.on);
  const [untilDay, setUntilDay] = useState(it.untilDay ?? "");
  const [note, setNote] = useState(it.note);
  const [busy, setBusy] = useState(false);
  const fixed = it.source === null && it.on; // the owner's own coaching
  const dirty = on !== it.on || (on && ((it.untilDay ?? "") !== untilDay || it.note !== note));
  const today = format(new Date(), "yyyy-MM-dd");

  const save = async () => {
    setBusy(true);
    const r = await api<View & { notes: string[]; on: boolean }>(`/api/admin/exemptions/${kind}/${id}`, { body: { item: it.item, on, until: on ? untilDay || null : null, note: on ? note : "" } });
    setBusy(false);
    if (!r.ok || !r.data) return onError(r.error ?? "That didn't save. Please try again.");
    const fresh = r.data.items.find((x) => x.item === it.item);
    if (fresh) {
      setOn(fresh.on);
      setUntilDay(fresh.untilDay ?? "");
      setNote(fresh.note);
    }
    onSaved(r.data);
  };

  return (
    <div className="space-y-2 rounded-2xl border border-line p-3" data-exempt-item={it.item}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold">{it.name}</div>
          <div className="text-xs text-muted">{it.detail}</div>
        </div>
        <Badge className={it.on ? "border-success/30 bg-success/15 text-success" : "border-line"}>{it.on ? "Free" : "Paid"}</Badge>
      </div>
      <div className="text-xs">
        <span className="text-muted">{statusLine(it)}</span>
        {it.paying && (
          <span className="text-muted">
            {" "}
            Paying through Stripe{it.paying.periodEnd ? `, ${it.paying.stopping ? "stops" : "renews"} ${day(it.paying.periodEnd)}` : ""}.
          </span>
        )}
        {it.hint && <span className="text-muted"> {it.hint}</span>}
      </div>
      {!fixed && (
        <>
          <Toggle checked={on} onChange={setOn} label="Exempt from payment" />
          {on && (
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-muted">
                <span>Free until (last free day; empty = no end)</span>
                <Input type="date" min={today} value={untilDay} onChange={(e) => setUntilDay(e.target.value)} aria-label={`${it.name}: free until`} />
              </label>
              <label className="space-y-1 text-xs text-muted">
                <span>Private note (only you see this)</span>
                <Input value={note} maxLength={200} placeholder="e.g. Beta tester" onChange={(e) => setNote(e.target.value)} aria-label={`${it.name}: private note`} />
              </label>
            </div>
          )}
          {on && !it.on && it.paying && !it.paying.stopping && (
            <p className="text-xs text-pr">They pay for this now. Their subscription will stop at the end of the month they&apos;ve paid for.</p>
          )}
          {!on && it.on && <p className="text-xs text-pr">They go back to the usual price. Anyone who never had a free month gets one first. They&apos;ll be told.</p>}
          {dirty && (
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setOn(it.on);
                  setUntilDay(it.untilDay ?? "");
                  setNote(it.note);
                }}
                disabled={busy}
              >
                Undo
              </Button>
              <Button size="sm" onClick={() => void save()} disabled={busy}>
                {busy ? "Saving…" : on && !it.on ? "Exempt them" : !on ? "Switch off" : "Save changes"}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const ACTION_TEXT: Record<LogView["action"], string> = { on: "Switched on", changed: "Changed", off: "Switched off", ended: "Ended" };

function HistoryList({ log, items }: { log: LogView[]; items: ItemView[] }) {
  const [all, setAll] = useState(false);
  if (!log.length) return <p className="text-xs text-muted">No changes yet.</p>;
  const shown = all ? log : log.slice(0, 5);
  const nameOf = (i: ExemptItem) => items.find((x) => x.item === i)?.name ?? SHORT[i];
  return (
    <div className="space-y-2" data-exempt-history>
      <div className="flex items-center gap-1.5 text-sm font-semibold">
        <History size={14} /> History
      </div>
      <ul className="space-y-1.5 text-xs">
        {shown.map((l) => (
          <li key={l.id} className="rounded-lg border border-line px-2.5 py-1.5">
            <span className="font-semibold">{day(l.at)}</span> · {nameOf(l.item)} · {ACTION_TEXT[l.action]}
            {(l.action === "on" || l.action === "changed") && (l.until ? ` until ${lastDay(l.until)}` : " (no end)")} · <span className="text-muted">{l.by}</span>
            {l.note && <span className="text-muted"> · “{l.note}”</span>}
          </li>
        ))}
      </ul>
      {log.length > 5 && (
        <button type="button" className="text-xs font-semibold text-muted hover:text-ink" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${log.length}`}
        </button>
      )}
    </div>
  );
}
