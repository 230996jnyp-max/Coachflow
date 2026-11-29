/*
 * The paid AI plans for people training on their own (no coach, no gym). Shared by the server and the screens.
 * AI trainer S$30/mo, AI assistant S$30/mo, or both for S$50/mo. No free trial. PTs, gyms and the clients they look after do not
 * get either feature (they have their coach), so there is no price for them.
 */

export type AiFeature = "trainer" | "assistant";
export type AiPlanId = "TRAINER" | "ASSISTANT" | "BOTH";

export const AI_PLAN_IDS: AiPlanId[] = ["TRAINER", "ASSISTANT", "BOTH"];

/** Monthly prices in Singapore cents. */
export const AI_PLAN_CENTS: Record<AiPlanId, number> = { TRAINER: 3000, ASSISTANT: 3000, BOTH: 5000 };

export const AI_PLAN_NAME: Record<AiPlanId, string> = {
  TRAINER: "AI trainer",
  ASSISTANT: "AI assistant",
  BOTH: "AI trainer + AI assistant",
};

export const AI_PLAN_BLURB: Record<AiPlanId, string> = {
  TRAINER: "A workout plan made for you each week, from your goals and health, that adjusts to how training went.",
  ASSISTANT: "Talk to CoachFlow in your own words: start and finish workouts, check your progress, and ask anything about your training.",
  BOTH: "Both of the above, and you save S$10 a month.",
};

/** What a bought plan unlocks. */
export const planGives = (plan: string | null | undefined, feature: AiFeature): boolean =>
  plan === "BOTH" || (plan === "TRAINER" && feature === "trainer") || (plan === "ASSISTANT" && feature === "assistant");

export const isAiPlanId = (v: unknown): v is AiPlanId => typeof v === "string" && (AI_PLAN_IDS as string[]).includes(v);

/** Days of free AI trainer for someone who already had it when the plans were switched on (the owner can set a date instead). */
export const AI_GRANDFATHER_DAYS = 30;

export interface AiPlanView {
  /** The owner has switched the paid plans on. Until then everything works as before. */
  enforced: boolean;
  /** A solo person can buy and use these. Everyone else sees no AI plan screens. */
  eligible: boolean;
  trainer: boolean;
  assistant: boolean;
  /** Why they have each feature: bought it, free for a set time (existing users), or the plans are not switched on yet. */
  trainerVia: "paid" | "free" | "open" | "none";
  assistantVia: "paid" | "free" | "open" | "none";
  plan: AiPlanId | null;
  status: "NONE" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  /** When the paid month ends (renews, or ends if they cancelled). */
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** When the free access for existing users ends. */
  freeUntil: string | null;
  /** They have a Stripe customer, so "Manage billing" works. */
  canManage: boolean;
  prices: Record<AiPlanId, number>;
}
