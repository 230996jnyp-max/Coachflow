"use client";

import { format, parseISO } from "date-fns";
import { Image as ImageIcon, LifeBuoy, MessageSquareHeart, Send, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, Notice, Segmented, Select, Textarea } from "@/components/ui";
import { api } from "@/lib/store";
import { categoryLabel, LIMITS, STATUS_LABEL, type TicketKind, type TicketStatus, type TicketView } from "@/lib/supportForm";

interface Inbox {
  tickets: TicketView[];
  counts: Record<TicketStatus, number>;
}

const TONE: Record<TicketStatus, string> = {
  NEW: "border-accent/30 bg-accent/15 text-accent",
  IN_PROGRESS: "border-pr/30 bg-pr/15 text-ink",
  DONE: "border-success/30 bg-success/15 text-success",
};

/** Admin > Support: messages sent from the Support page. Move them along, keep a private note, and answer by email. */
export function SupportPanel({ onCount }: { onCount?: (newCount: number) => void }) {
  const [status, setStatus] = useState<TicketStatus | "ALL">("NEW");
  const [kind, setKind] = useState<TicketKind | "ALL">("ALL");
  const [data, setData] = useState<Inbox | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (status !== "ALL") q.set("status", status);
    if (kind !== "ALL") q.set("kind", kind);
    const r = await api<Inbox>(`/api/admin/support?${q}`);
    if (r.ok && r.data) {
      setData(r.data);
      setError(null);
      onCount?.(r.data.counts.NEW);
    } else setError(r.error ?? "Couldn't load the support messages.");
  }, [status, kind, onCount]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const replace = (t: TicketView) => {
    // A message that no longer fits the filter (e.g. just marked done while looking at New) leaves the list on the next refresh.
    setData((d) => (d ? { ...d, tickets: d.tickets.map((x) => (x.id === t.id ? t : x)) } : d));
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<TicketStatus | "ALL">
          value={status}
          onChange={setStatus}
          options={[
            { value: "NEW", label: `New${data ? ` (${data.counts.NEW})` : ""}` },
            { value: "IN_PROGRESS", label: `In progress${data ? ` (${data.counts.IN_PROGRESS})` : ""}` },
            { value: "DONE", label: "Done" },
            { value: "ALL", label: "All" },
          ]}
        />
        <Segmented<TicketKind | "ALL">
          value={kind}
          onChange={setKind}
          options={[
            { value: "ALL", label: "Everything" },
            { value: "SUPPORT", label: "Support" },
            { value: "FEEDBACK", label: "Feedback" },
          ]}
        />
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {!data && !error && <p className="text-sm text-muted">Loading…</p>}
      {data && data.tickets.length === 0 && <EmptyState icon={<LifeBuoy size={28} />} title="Nothing here" hint={status === "NEW" ? "No new messages. You're all caught up." : "No messages match this filter."} />}
      {data?.tickets.map((t) => (
        <TicketCard key={t.id} t={t} onChange={replace} />
      ))}
    </div>
  );
}

function TicketCard({ t, onChange }: { t: TicketView; onChange: (t: TicketView) => void }) {
  const [note, setNote] = useState(t.adminNote);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const patch = async (body: { status?: TicketStatus; adminNote?: string }) => {
    setBusy("patch");
    setMsg(null);
    const r = await api<{ ticket: TicketView }>(`/api/admin/support/${t.id}`, { method: "PATCH", body });
    setBusy(null);
    if (!r.ok || !r.data) return setMsg({ tone: "error", text: r.error ?? "Couldn't save that." });
    onChange(r.data.ticket);
  };

  const send = async () => {
    setBusy("reply");
    setMsg(null);
    const r = await api<{ ticket: TicketView }>(`/api/admin/support/${t.id}`, { body: { action: "reply", message: reply } });
    setBusy(null);
    if (!r.ok || !r.data) return setMsg({ tone: "error", text: r.error ?? "Couldn't send the reply." });
    setReply("");
    setMsg({ tone: "success", text: `Reply sent to ${t.email}.` });
    onChange(r.data.ticket);
  };

  const Icon = t.kind === "FEEDBACK" ? MessageSquareHeart : LifeBuoy;
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Icon size={18} className="text-accent" />
        <span className="font-semibold">{t.name || "Someone"}</span>
        <Badge className={TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
        <Badge>{t.kind === "FEEDBACK" ? "Feedback" : "Support"}</Badge>
        <Badge>{categoryLabel(t.kind, t.category)}</Badge>
        {t.role && <Badge>{t.role.toLowerCase()}</Badge>}
        {t.rating ? (
          <span className="inline-flex items-center gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={14} className={n <= t.rating! ? "fill-accent text-accent" : "text-muted"} />
            ))}
          </span>
        ) : null}
        <span className="ml-auto text-xs text-muted">
          {t.ref} · {format(parseISO(t.createdAt), "d MMM yyyy, HH:mm")}
        </span>
      </div>

      <div className="text-xs text-muted">
        {t.email ? <a className="font-semibold text-accent" href={`mailto:${t.email}`}>{t.email}</a> : "No email left"}
        {t.username ? ` · @${t.username}` : " · not signed in"}
        {t.page ? ` · from ${t.page}` : ""}
      </div>

      {t.subject && <div className="text-sm font-semibold">{t.subject}</div>}
      <p className="whitespace-pre-wrap text-sm">{t.message}</p>

      {t.hasAttachment && (
        <a href={`/api/admin/support/${t.id}/attachment`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small screenshot served by our own API */}
          <img src={`/api/admin/support/${t.id}/attachment`} alt="Screenshot sent with the message" className="h-20 w-20 rounded-lg border border-line object-cover" />
          <span className="inline-flex items-center gap-1">
            <ImageIcon size={14} /> Open screenshot
          </span>
        </a>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Select value={t.status} onChange={(e) => void patch({ status: e.target.value as TicketStatus })} disabled={busy === "patch"} aria-label="Status" className="!w-auto">
          <option value="NEW">New</option>
          <option value="IN_PROGRESS">In progress</option>
          <option value="DONE">Done</option>
        </Select>
        {t.repliedAt && <span className="text-xs text-muted">Replied {format(parseISO(t.repliedAt), "d MMM, HH:mm")}</span>}
      </div>

      <Textarea value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== t.adminNote && void patch({ adminNote: note })} rows={2} maxLength={LIMITS.note.max} placeholder="Private note (only you see this)" aria-label="Private note" />

      {t.email ? (
        <div className="space-y-2">
          <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={LIMITS.reply.max} placeholder={`Reply to ${t.name || "them"} by email…`} aria-label="Reply" />
          <Button size="sm" onClick={() => void send()} disabled={busy === "reply" || reply.trim().length < LIMITS.reply.min}>
            <Send size={14} /> {busy === "reply" ? "Sending…" : "Send reply and mark done"}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted">They didn&apos;t leave an email, so there&apos;s no one to reply to.</p>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </Card>
  );
}
