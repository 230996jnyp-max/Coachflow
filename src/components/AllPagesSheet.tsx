"use client";

import { Pencil, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav";

/**
 * Phones: every page in the person's menu, one tap away (the bottom bar only holds Home and four chosen tabs). A link at the top opens
 * Settings > Appearance > Bottom tabs to change which four. Closes on a tap outside, the X, Esc, or after choosing a page.
 */
export function AllPagesSheet({ open, onClose, nav, inBar, active }: { open: boolean; onClose: () => void; nav: NavItem[]; inBar: string[]; active: (href: string) => boolean }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="All pages">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="pb-safe animate-fade-in absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-surface p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-base font-bold">All pages</div>
            <div className="text-xs text-muted">Tabs marked “In your bar” are on your bottom bar.</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-field hover:text-ink">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={onClose}
              className={cn(
                "relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-center text-xs font-semibold",
                active(n.href) ? "border-accent/50 bg-accent/10 text-accent" : "border-line bg-field text-ink",
              )}
            >
              {n.icon}
              <span className="leading-tight">{n.label}</span>
              {inBar.includes(n.href) && <span className="absolute right-1.5 top-1.5 rounded-full bg-accent/15 px-1.5 text-[9px] font-bold text-accent">In your bar</span>}
            </Link>
          ))}
        </div>
        <Link href="/settings/appearance#bottom-tabs" onClick={onClose} className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line text-sm font-semibold text-ink">
          <Pencil size={15} /> Choose your bottom tabs
        </Link>
      </div>
    </div>
  );
}
