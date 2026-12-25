"use client";

import { ArrowRight, Compass, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useWhatsNew } from "@/components/whatsnew/useWhatsNew";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { markNewsSeen } from "@/lib/store";
import { startTour } from "@/lib/tour";
import { tourFor, type NewsEntry } from "@/lib/whatsNew";

const day = (iso: string) => new Date(`${iso}T12:00:00+08:00`).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Singapore" });

/**
 * What's new in CoachFlow, for the signed-in person: only what applies to them (coach, client, solo, gym, owner), newest first. Entries
 * that were new when the page opened keep their "New" tag while it's open; opening the page counts them as seen (the dot clears).
 */
export default function WhatsNewPage() {
  const { user, who, items, unseen } = useWhatsNew();
  const [freshIds, setFreshIds] = useState<Set<string> | null>(null);
  const marked = useRef(false);

  // Remember what was new when the page opened, then mark it all seen (a moment later, so the tags are noticed first).
  useEffect(() => {
    if (!user || freshIds !== null) return;
    const t = setTimeout(() => setFreshIds(new Set(unseen.map((e) => e.id))), 0);
    return () => clearTimeout(t);
  }, [user, unseen, freshIds]);
  useEffect(() => {
    if (!user || freshIds === null || marked.current) return;
    marked.current = true;
    const t = setTimeout(() => markNewsSeen(items.map((e) => e.id)), 1500);
    return () => clearTimeout(t);
  }, [user, freshIds, items]);

  if (!user) return null;

  // Group by date, newest first.
  const groups: { date: string; entries: NewsEntry[] }[] = [];
  for (const e of items) {
    const g = groups.find((x) => x.date === e.date);
    if (g) g.entries.push(e);
    else groups.push({ date: e.date, entries: [e] });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="What's new" subtitle="The latest in CoachFlow, picked for how you use it." />
      {items.length === 0 ? (
        <EmptyState icon={<Sparkles size={22} />} title="Nothing new yet" hint="When something new arrives that's useful to you, it shows up here." />
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.date} aria-labelledby={`wn-${g.date}`}>
              <h2 id={`wn-${g.date}`} className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                {day(g.date)}
              </h2>
              <div className="space-y-3">
                {g.entries.map((e) => {
                  const tour = tourFor(e, who);
                  const fresh = freshIds?.has(e.id) ?? false;
                  return (
                    <Card key={e.id} className={`p-4 sm:p-5 ${fresh ? "border-accent/50" : ""}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold">{e.title}</h3>
                        {fresh && <Badge className="border-accent/40 bg-accent/10 text-accent">New</Badge>}
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{e.body}</p>
                      {(tour || e.href) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {tour && (
                            <Button size="sm" onClick={() => startTour([tour])}>
                              <Compass size={14} /> Show me
                            </Button>
                          )}
                          {e.href && (
                            <Link href={e.href} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-field px-3 text-sm font-semibold text-ink hover:border-accent/50">
                              {e.hrefLabel ?? "Open"} <ArrowRight size={14} aria-hidden />
                            </Link>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="text-center text-xs text-muted">
            You can watch any part of the guided tour again from{" "}
            <Link href="/settings/help" className="font-semibold text-accent">
              Settings, Legal &amp; help
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
