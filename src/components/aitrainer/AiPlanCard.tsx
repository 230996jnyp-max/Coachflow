"use client";

import { Check, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { AI_PLAN_BLURB, AI_PLAN_IDS, AI_PLAN_NAME, planGives, type AiPlanId, type AiPlanView } from "@/lib/aiPlan";
import { api } from "@/lib/store";

const money = (cents: number): string => `S$${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`;
const day = (iso: string): string => new Date(iso).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Singapore" });

/**
 * The AI plan for someone training on their own: the AI trainer (S$30 a month, includes the AI assistant). No free trial. Shows what
 * they have, lets them buy it (or move to it from an older plan), and opens Stripe's page to cancel or change the card.
 */
export function AiPlanCard({ plan, onChanged }: { plan: AiPlanView; onChanged?: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paying = plan.status === "ACTIVE" || plan.status === "PAST_DUE";

  const buy = async (id: AiPlanId) => {
    setBusy(id);
    setError(null);
    const r = await api<{ url: string | null; changed: boolean }>("/api/ai-plan", { body: { action: "checkout", plan: id } });
    if (!r.ok || !r.data) {
      setBusy(null);
      return setError(r.error ?? "That didn't work. Please try again.");
    }
    if (r.data.url) return window.location.assign(r.data.url); // keep the button busy while the page changes
    setBusy(null);
    onChanged?.();
  };

  const manage = async () => {
    setBusy("portal");
    setError(null);
    const r = await api<{ url: string }>("/api/ai-plan", { body: { action: "portal" } });
    if (!r.ok || !r.data?.url) {
      setBusy(null);
      return setError(r.error ?? "That didn't work. Please try again.");
    }
    window.location.assign(r.data.url);
  };

  // What can be bought: the AI trainer plan, unless they already have it. Someone on an older plan (assistant only, or the bundle) can move to it.
  const offers = AI_PLAN_IDS.filter((id) => !(paying && plan.plan === id));
  const older = paying && !!plan.plan && plan.plan !== "TRAINER";

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 shrink-0 text-accent" size={22} />
        <div className="space-y-1 text-sm">
          <p className="font-semibold">{paying && plan.plan ? `Your plan: ${AI_PLAN_NAME[plan.plan]}` : "Get the AI trainer"}</p>
          <p className="text-muted">
            {paying && plan.plan
              ? `${money(plan.prices[plan.plan])} a month${plan.periodEnd ? (plan.cancelAtPeriodEnd ? `. Ends on ${day(plan.periodEnd)}.` : `. Renews on ${day(plan.periodEnd)}.`) : "."}`
              : "Billed monthly in Singapore dollars. Cancel any time. There is no free trial."}
          </p>
        </div>
      </div>

      {plan.status === "PAST_DUE" && <Notice tone="warn">Your last payment didn&apos;t go through. Update your card to keep your plan.</Notice>}
      {plan.trainerVia === "free" && plan.freeUntil && !paying && (
        <Notice tone="info">You have the AI trainer free until {day(plan.freeUntil)}. After that it is {money(plan.prices.TRAINER)} a month.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {offers.length > 0 && (
        <div className="grid gap-3">
          {offers.map((id) => (
            <div key={id} className="flex flex-col justify-between gap-3 rounded-xl border border-accent bg-accent/5 p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">{AI_PLAN_NAME[id]}</p>
                <p className="text-2xl font-bold">
                  {money(plan.prices[id])}
                  <span className="text-sm font-normal text-muted"> / month</span>
                </p>
                <p className="text-xs text-muted">{older ? "Switch to the plan that is sold now. The rest of this month is prorated." : AI_PLAN_BLURB[id]}</p>
              </div>
              <Button size="sm" disabled={busy !== null} onClick={() => void buy(id)}>
                {busy === id ? <LoaderCircle className="animate-spin" size={16} /> : null}
                {older ? `Switch to ${AI_PLAN_NAME[id]}` : `Get ${AI_PLAN_NAME[id]}`}
              </Button>
            </div>
          ))}
        </div>
      )}

      {paying && (
        <div className="space-y-2">
          <ul className="space-y-1 text-sm">
            {(["trainer", "assistant"] as const).map((f) => (
              <li key={f} className="flex items-center gap-2 text-muted">
                <Check size={14} className={planGives(plan.plan, f) ? "text-success" : "opacity-20"} />
                {f === "trainer" ? AI_PLAN_NAME.TRAINER : AI_PLAN_NAME.ASSISTANT}
                {!planGives(plan.plan, f) && " (not included)"}
              </li>
            ))}
          </ul>
        </div>
      )}
      {plan.canManage && (
        <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => void manage()}>
          {busy === "portal" ? <LoaderCircle className="animate-spin" size={16} /> : null} Manage billing or cancel
        </Button>
      )}
    </Card>
  );
}
