/*
 * The paid AI plans for people training on their own (no coach, no gym). Shared by the server and the screens.
 * One plan is sold: the AI trainer, S$30/mo, which also includes the AI assistant (asking the voice assistant in your own words).
 * No free trial. PTs, gyms and the clients they look after do not get either feature (they have their coach), so there is no price
 * for them. "ASSISTANT" (S$30) and "BOTH" (S$50) are no longer sold, but people who already bought one keep what they paid for until
 * they cancel or switch to the AI trainer plan, so the ids stay here.
 */

export type AiFeature = "trainer" | "assistant";
export type AiPlanId = "TRAINER" | "ASSISTANT" | "BOTH";

/** The plans anyone can buy now. */
export const AI_PLAN_IDS: AiPlanId[] = ["TRAINER"];
/** Every plan that can still be on someone's account, including the two that are no longer sold. */
export const AI_PLAN_IDS_ALL: AiPlanId[] = ["TRAINER", "ASSISTANT", "BOTH"];

/** Monthly prices in Singapore cents. */
export const AI_PLAN_CENTS: Record<AiPlanId, number> = { TRAINER: 3000, ASSISTANT: 3000, BOTH: 5000 };

export const AI_PLAN_NAME: Record<AiPlanId, string> = {
  TRAINER: "AI trainer",
  ASSISTANT: "AI assistant",
  BOTH: "AI trainer + AI assistant",
};

export const AI_PLAN_BLURB: Record<AiPlanId, string> = {
  TRAINER: "A workout plan made for you each week, from your goals and health, that adjusts to how training went. Includes the AI assistant: talk to CoachFlow in your own words.",
  ASSISTANT: "Talk to CoachFlow in your own words: start and finish workouts, check your progress, and ask anything about your training.",
  BOTH: "The AI trainer and the AI assistant (an older plan that is no longer sold).",
};

/** What a bought plan unlocks. */
export const planGives = (plan: string | null | undefined, feature: AiFeature): boolean =>
  plan === "BOTH" || plan === "TRAINER" || (plan === "ASSISTANT" && feature === "assistant");

/** Any plan that can be on an account (including the two no longer sold). Used when reading Stripe events and saved rows. */
export const isAiPlanId = (v: unknown): v is AiPlanId => typeof v === "string" && (AI_PLAN_IDS_ALL as string[]).includes(v);
/** A plan someone may buy today. */
export const isSoldAiPlan = (v: unknown): v is AiPlanId => typeof v === "string" && (AI_PLAN_IDS as string[]).includes(v);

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
