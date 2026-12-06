"use client";

import { CheckCircle2, ImagePlus, LifeBuoy, MessageSquareHeart, Star, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Captcha } from "@/components/signup/Captcha";
import { Button, Card, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { pictureToUpload } from "@/lib/image";
import { api } from "@/lib/store";
import { categoriesFor, LIMITS, type TicketKind } from "@/lib/supportForm";

interface Me {
  name: string;
  email: string;
  role: string;
}

const OPTIONS: { kind: TicketKind; icon: typeof LifeBuoy; title: string; blurb: string }[] = [
  { kind: "SUPPORT", icon: LifeBuoy, title: "I need help", blurb: "Ask a question or report a problem. We'll reply to you by email." },
  { kind: "FEEDBACK", icon: MessageSquareHeart, title: "I have feedback", blurb: "Tell us what you like, what's confusing, or what you'd like to see." },
];

/**
 * The support / feedback form. Two choices: a support question (we reply by email) or feedback (a rating and a note; a reply is optional).
 * Works signed in (name and email filled in from the account) or signed out (so someone locked out can still reach us).
 */
export function SupportForm() {
  // The page they came from (the in-app Help link adds ?from=/settings), so we can see where a problem happened.
  const [from, setFrom] = useState("");
  const [kind, setKind] = useState<TicketKind | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [category, setCategory] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rating, setRating] = useState(0);
  const [pic, setPic] = useState<{ mime: string; data: string; preview: string } | null>(null);
  const [picBusy, setPicBusy] = useState(false);
  const [token, setToken] = useState("");
  const [honey, setHoney] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ ref: string; kind: TicketKind; email: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("from") ?? "";
    // Only a path inside the app, never an address.
    if (!f.startsWith("/") || f.startsWith("//")) return;
    const t = setTimeout(() => setFrom(f.slice(0, 200)), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    let alive = true;
    void api<{ me: Me | null }>("/api/support").then((r) => {
      if (alive && r.ok && r.data?.me) setMe(r.data.me);
    });
    return () => {
      alive = false;
    };
  }, []);

  const choose = (k: TicketKind) => {
    setKind(k);
    setCategory("");
    setError(null);
    setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setPicBusy(true);
    try {
      const p = await pictureToUpload(f, "bg");
      if (p.data.length * 0.75 > LIMITS.imageBytes) throw new Error("That picture is too large. Try a smaller screenshot.");
      setPic({ ...p, preview: `data:${p.mime};base64,${p.data}` });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That picture couldn't be used.");
    } finally {
      setPicBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onToken = useCallback((t: string) => setToken(t), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kind || busy) return;
    setError(null);
    if (!category) return setError("Please pick a topic.");
    if (message.trim().length < LIMITS.message.min) return setError("Please tell us a little more (at least a sentence).");
    const contact = me?.email || email.trim();
    if (kind === "SUPPORT" && !contact) return setError("Please add your email so we can reply.");
    if (!me && !name.trim()) return setError("Please add your name.");
    setBusy(true);
    const r = await api<{ ok: boolean; ref: string }>("/api/support", {
      body: {
        kind,
        category,
        subject: kind === "SUPPORT" ? subject : undefined,
        message,
        name: me ? undefined : name,
        email: me?.email ? undefined : email,
        rating: kind === "FEEDBACK" && rating ? rating : undefined,
        page: from || undefined,
        attachment: pic ? { mime: pic.mime, data: pic.data } : undefined,
        captcha: token || undefined,
        website: honey,
      },
    });
    setBusy(false);
    if (!r.ok || !r.data) return setError(r.error ?? "We couldn't send that. Please try again.");
    setDone({ ref: r.data.ref, kind, email: contact });
    setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const again = () => {
    setDone(null);
    setKind(null);
    setSubject("");
    setMessage("");
    setRating(0);
    setPic(null);
    setCategory("");
  };

  if (done) {
    return (
      <div ref={top}>
        <Card className="space-y-3 p-6 text-center" role="status">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
            <CheckCircle2 size={28} />
          </div>
          <h2 className="text-xl font-bold">{done.kind === "FEEDBACK" ? "Thank you for your feedback" : "We've got your message"}</h2>
          <p className="text-sm text-muted">
            Your reference is <strong className="text-ink">{done.ref}</strong>.{" "}
            {done.kind === "SUPPORT" ? "We usually reply within two working days, by email" : "We read all of it"}
            {done.email ? `. A confirmation is on its way to ${done.email}.` : "."}
          </p>
          <Button variant="secondary" onClick={again}>
            Send another
          </Button>
        </Card>
      </div>
    );
  }

  const cats = kind ? categoriesFor(kind) : [];
  return (
    <div ref={top} className="space-y-4">
      <div role="radiogroup" aria-label="What would you like to do?" className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((o) => {
          const on = kind === o.kind;
          return (
            <button
              key={o.kind}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => choose(o.kind)}
              className={`flex min-h-24 items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${on ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-accent/60"}`}
            >
              <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? "bg-accent text-on-accent" : "bg-accent/15 text-accent"}`}>
                <o.icon size={20} />
              </span>
              <span>
                <span className="block text-base font-bold">{o.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{o.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>

      {kind && (
        <form onSubmit={submit} className="animate-fade-in space-y-4 rounded-2xl border border-line bg-surface p-5" noValidate>
          <h2 className="text-lg font-bold">{kind === "SUPPORT" ? "Ask us for help" : "Share your feedback"}</h2>

          {kind === "FEEDBACK" && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">How are you finding CoachFlow? (optional)</span>
              <div role="radiogroup" aria-label="Rating out of 5" className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} onClick={() => setRating(rating === n ? 0 : n)} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-field">
                    <Star size={26} className={n <= rating ? "fill-accent text-accent" : "text-muted"} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <Field label="What's it about?">
            <Select value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="">Choose a topic…</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>

          {kind === "SUPPORT" && (
            <Field label="Subject (optional)">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={LIMITS.subject.max} placeholder="A few words" />
            </Field>
          )}

          <Field label={kind === "SUPPORT" ? "Tell us what's going on" : "Your feedback"} hint={kind === "SUPPORT" ? "What were you doing, and what happened? Please never include your password." : undefined}>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={LIMITS.message.max} required />
          </Field>
          <div className="-mt-2 text-right text-xs text-muted">
            {message.length}/{LIMITS.message.max}
          </div>

          {me ? (
            <p className="rounded-xl border border-line bg-field/40 px-3 py-2 text-sm text-muted">
              Sending as <strong className="text-ink">{me.name}</strong>
              {me.email ? ` (${me.email})` : ""}. We&apos;ll use your account to reply.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your name">
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name.max} autoComplete="name" />
              </Field>
              <Field label={kind === "SUPPORT" ? "Your email" : "Your email (optional)"} hint={kind === "FEEDBACK" ? "Only if you'd like a reply." : undefined}>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
              </Field>
            </div>
          )}
          {me && !me.email && (
            <Field label="Your email" hint="Your account has no email on file, so we need one to reply.">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
            </Field>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">Screenshot (optional)</span>
            {pic ? (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-field/40 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picture they chose */}
                <img src={pic.preview} alt="Your screenshot" className="h-16 w-16 rounded-lg object-cover" />
                <span className="flex-1 text-sm text-muted">Screenshot added</span>
                <button type="button" aria-label="Remove screenshot" onClick={() => setPic(null)} className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={picBusy}>
                  <ImagePlus size={16} /> {picBusy ? "Preparing…" : "Add a screenshot"}
                </Button>
              </>
            )}
          </div>

          {/* Only a script fills this in. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} />
            </label>
          </div>

          <Captcha onToken={onToken} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Sending…" : kind === "SUPPORT" ? "Send to support" : "Send feedback"}
          </Button>
        </form>
      )}
    </div>
  );
}
