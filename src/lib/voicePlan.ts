/*
 * The voice assistant for coaches, gyms and the clients of a coach. Shared by the server and the screens.
 *
 * - The fixed commands (today's schedule, a client's details, booking, moving and cancelling, payments and credits; for a gym's
 *   owner and admins also the whole gym) are free for every coach and gym, and a coach's clients get their own basic commands free.
 * - Asking in your own words (Claude) costs extra: S$10 a month for a coach, or S$10 a month for a gym, which covers everyone in it
 *   (owner, admins and every coach). A coach who pays their own S$10 stops being charged once their gym pays.
 * - People training on their own get it with the AI trainer plan (lib/aiPlan.ts). Clients of a coach never get Claude.
 */

export type VoicePlanKind = "COACH" | "GYM";

/** Monthly prices in Singapore cents. */
export const VOICE_PLAN_CENTS: Record<VoicePlanKind, number> = { COACH: 1000, GYM: 1000 };

export const VOICE_PLAN_NAME: Record<VoicePlanKind, string> = {
  COACH: "Voice assistant with AI (coach)",
  GYM: "Voice assistant with AI (whole gym)",
};

/** Who is speaking, for the commands they get. */
export type VoiceSpeaker = "solo" | "client" | "coach";

/** Why someone can ask in their own words: their own plan, their gym's, the AI trainer plan (solo), or they own the app. */
export type ClaudeVia = "coach" | "gym" | "solo" | "free" | "owner" | "none";

export interface VoiceAccessView {
  speaker: VoiceSpeaker;
  /** The fixed commands. Everyone who sees the assistant has them. */
  basic: true;
  /** Asking in your own words. */
  claude: boolean;
  claudeVia: ClaudeVia;
  /** The owner has switched paid AI features on (AI_PLANS_ENFORCED=1). Until then nobody gets Claude, so nothing can cost money. */
  enforced: boolean;
  /** Gym owner or admin commands they may use (each follows a gym permission). */
  gym: { name: string; today: boolean; classes: boolean; performance: boolean; money: boolean } | null;
  /** What this person could buy to get Claude (null: nothing to buy, or not their decision). */
  canBuy: VoicePlanKind | null;
  /** Their own S$10 plan, if any. */
  coachPlan: PlanState | null;
  /** Their gym's S$10 plan, if they are in a gym. */
  gymPlan: PlanState | null;
  prices: Record<VoicePlanKind, number>;
}

export interface PlanState {
  status: "NONE" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** A Stripe customer exists, so "Manage billing" works. */
  canManage: boolean;
}

/** A plan counts while active, or while a payment is late but the month already paid for has not ended. */
export function planPaid(p: { status: string; periodEnd: Date | null } | null | undefined, now = new Date()): boolean {
  if (!p) return false;
  if (p.status === "ACTIVE") return true;
  return p.status === "PAST_DUE" && !!p.periodEnd && p.periodEnd.getTime() > now.getTime();
}

/** Decides who pays for Claude, in order: the app owner, the gym's plan, the coach's own plan. Pure, for the server and the tests. */
export function claudeViaFor(opts: { enforced: boolean; isAppOwner: boolean; gymPaid: boolean; coachPaid: boolean }): ClaudeVia {
  if (!opts.enforced) return "none";
  if (opts.isAppOwner) return "owner";
  if (opts.gymPaid) return "gym";
  if (opts.coachPaid) return "coach";
  return "none";
}

export const money = (cents: number) => `S$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
