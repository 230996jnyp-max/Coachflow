"use client";

import { Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTourWho } from "@/components/tour/useTourWho";
import { useWhatsNew } from "@/components/whatsnew/useWhatsNew";
import { Button } from "@/components/ui";
import { markNewsSeen, markToursSeen } from "@/lib/store";
import { startTour, useTour } from "@/lib/tour";
import { whatsNewFor } from "@/lib/tourSteps";

/**
 * Offered once to someone who has used CoachFlow before: the new What's new entries that apply to them, and any new part of the guided
 * tour they haven't seen. "Show me" plays the new tour parts, "See what's new" opens the page, and "Not now" or the close button
 * remember the answer so it isn't offered again. Everything stays on the What's new page and in Settings, Legal & help.
 */
export function WhatsNew() {
  const { user, who, seen } = useTourWho();
  const { unseen } = useWhatsNew();
  const tour = useTour();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  const seenKey = seen.join(",");
  const parts = useMemo(() => whatsNewFor(who, seenKey ? seenKey.split(",") : [], user?.hasCompletedOnboarding === true), [who, seenKey, user?.hasCompletedOnboarding]);
  // A brand-new account gets the full tour first; the news waits until they've finished it.
  const news = user?.hasCompletedOnboarding === true ? unseen : [];

  // Not the moment someone signs in, and never on screens where they are busy (or on the What's new page itself).
  const show =
    !!user &&
    !user.mustChangePassword &&
    (parts.length > 0 || news.length > 0) &&
    !tour.active &&
    !pathname.startsWith("/floor") &&
    !pathname.startsWith("/workout/") &&
    !pathname.startsWith("/settings/password") &&
    !pathname.startsWith("/whats-new");
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, [show]);

  if (!show || !ready) return null;
  const ids = parts.map((p) => p.id);
  const dismiss = () => {
    markToursSeen(ids);
    markNewsSeen(news.map((n) => n.id));
  };
  const top = news.slice(0, 3);
  // Something worth doing straight away (like choosing your phone tabs) gets its own button.
  const cta = news.find((n) => n.cta && n.href);

  return (
    <div role="region" aria-label="What's new" className="fixed inset-x-3 top-16 z-[70] rounded-2xl border border-accent/40 bg-surface p-4 shadow-2xl md:left-auto md:right-4 md:top-4 md:w-96">
      <div className="flex items-start gap-3">
        <Sparkles size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="font-bold">New in CoachFlow</div>
          <ul className="mt-1 space-y-1 text-sm text-muted">
            {top.length > 0
              ? top.map((n) => (
                  <li key={n.id}>
                    <span className="font-semibold text-ink">{n.title}</span>
                  </li>
                ))
              : parts.map((p) => (
                  <li key={p.id}>
                    <span className="font-semibold text-ink">{p.label}.</span> {p.blurb}.
                  </li>
                ))}
            {news.length > top.length && <li>…and {news.length - top.length} more.</li>}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {ids.length > 0 && (
              <Button
                size="sm"
                onClick={() => {
                  markNewsSeen(news.map((n) => n.id));
                  startTour(ids);
                }}
              >
                Show me (1 minute)
              </Button>
            )}
            {cta && (
              <Link
                href={cta.href!}
                onClick={dismiss}
                className="inline-flex min-h-9 items-center rounded-xl bg-accent px-3 text-sm font-semibold text-on-accent"
              >
                {cta.hrefLabel ?? "Open"}
              </Link>
            )}
            {news.length > 0 && (
              <Link href="/whats-new" onClick={() => markToursSeen(ids)} className="inline-flex min-h-9 items-center rounded-xl border border-line bg-field px-3 text-sm font-semibold text-ink hover:border-accent/50">
                See what&apos;s new
              </Link>
            )}
            <Button size="sm" variant="ghost" onClick={dismiss}>
              Not now
            </Button>
          </div>
        </div>
        <button type="button" aria-label="Close" onClick={dismiss} className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-ink">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
