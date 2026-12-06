"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { money, type VoiceAccessView, type VoicePlanKind } from "@/lib/voicePlan";

/** Back from Stripe checkout ("?voice=success"). */
export const backFromCheckout = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("voice") === "success";

/** For coaches and gyms: whether asking in your own words is on, and the plan to switch it on or manage it. */
export function FlowPlanStrip({ access, justBought }: { access: VoiceAccessView; justBought: boolean }) {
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
  const btn = "inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-bold disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[11px] leading-snug text-muted">
      <Sparkles size={13} className="text-accent" aria-hidden />
      {justBought && via === "none" && <span className="font-semibold text-ink">Thanks! AI is switching on; it can take a minute after payment.</span>}
      {via === "owner" && <span>Ask in your own words: on (app owner).</span>}
      {via === "gym" && <span>Ask in your own words: on, included in {access.gym?.name ?? "your gym"}&apos;s plan.</span>}
      {via === "coach" && (
        <span>
          Ask in your own words: on ({money(access.prices.COACH)} a month{ending?.cancelAtPeriodEnd && ending.periodEnd ? `, ends ${new Date(ending.periodEnd).toLocaleDateString("en-SG")}` : ""}).
        </span>
      )}
      {via === "none" && !justBought && access.canBuy === "COACH" && <span>The commands are free. To ask in your own words too, add AI for {money(access.prices.COACH)} a month.</span>}
      {via === "none" && !justBought && access.canBuy === "GYM" && <span>The commands are free. To ask in your own words, add AI for the whole gym (owner, admins and every coach) for {money(access.prices.GYM)} a month.</span>}
      {via === "none" && access.canBuy && (
        <button type="button" disabled={busy} onClick={() => void go("checkout", access.canBuy!)} className={`${btn} border-accent/50 text-accent hover:bg-accent/10`}>
          Add AI · {money(access.prices[access.canBuy])}/mo
        </button>
      )}
      {manage && (
        <button type="button" disabled={busy} onClick={() => void go("portal", manage)} className={`${btn} border-transparent text-muted hover:text-ink`}>
          Manage billing
        </button>
      )}
      {error && <span className="w-full font-semibold text-danger">{error}</span>}
    </div>
  );
}
