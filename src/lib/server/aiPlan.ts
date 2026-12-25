import "server-only";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { AI_GRANDFATHER_DAYS, AI_PLAN_CENTS, AI_PLAN_NAME, isAiPlanId, isSoldAiPlan, planGives, type AiFeature, type AiPlanId, type AiPlanView } from "@/lib/aiPlan";
import { isMinorRow } from "./accounts";
import { isSoloUser } from "./aiTrainer";
import { stripe, taxOn } from "./billing";
import { db } from "./db";
import { exemptNow } from "./exemptionCheck";
import { badRequest, forbidden, HttpError } from "./http";
import { aiPlans, aiTrainerProfiles, type AiPlanRow, type UserRow } from "./schema";

/*
 * The paid AI plan for people training on their own: the AI trainer, S$30 a month, which includes the AI assistant. No free trial.
 * (An AI assistant plan at S$30 and a bundle at S$50 were sold until 7 Dec 2026; people who bought them keep them until they
 * cancel or switch to the AI trainer plan.)
 *
 * Nothing changes for anyone until the owner switches the plans on (AI_PLANS_ENFORCED=1), the same way BILLING_ENFORCED works for
 * coaches. When it is on:
 *  - a solo person needs a bought plan for the feature;
 *  - someone who already had the AI trainer set up when the plans were switched on keeps it (and the assistant) free for 30 days (or until
 *    AI_PLANS_FREE_UNTIL, a date the owner sets, e.g. 2027-01-31). That is decided once, the first time they are seen;
 *  - everyone else (PTs, gyms and the clients of a coach) has neither feature.
 * One Stripe subscription per person. Someone on an older plan who asks for the AI trainer plan is moved to it in place (prorated).
 */

export const aiPlansEnforced = (): boolean => process.env.AI_PLANS_ENFORCED === "1";

const DAY = 86_400_000;

/** The owner's date for the end of the free access for existing users (inclusive, Singapore time), if one is set. */
function ownerFreeUntil(): Date | null {
  const v = process.env.AI_PLANS_FREE_UNTIL?.trim();
  if (!v) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T23:59:59+08:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** When the free access of an existing user ends (null if they were never grandfathered). */
function freeEnd(row: AiPlanRow | null): Date | null {
  if (!row?.grandfatheredAt) return null;
  return ownerFreeUntil() ?? new Date(row.grandfatheredAt.getTime() + AI_GRANDFATHER_DAYS * DAY);
}

async function getRow(userId: string): Promise<AiPlanRow | null> {
  const d = await db();
  const [row] = await d.select().from(aiPlans).where(eq(aiPlans.userId, userId)).limit(1);
  return row ?? null;
}

async function getOrCreateRow(userId: string): Promise<AiPlanRow> {
  const have = await getRow(userId);
  if (have) return have;
  const d = await db();
  await d.insert(aiPlans).values({ userId }).onConflictDoNothing();
  return (await getRow(userId))!;
}

/**
 * Decides, once, whether this person already had the AI trainer when the plans were switched on. Only called while the plans are on:
 * the first time they are seen, a saved AI trainer profile means they are an existing user; after that nobody can qualify.
 */
async function ensureChecked(userId: string): Promise<AiPlanRow> {
  const row = await getOrCreateRow(userId);
  if (row.checkedAt) return row;
  const d = await db();
  const [profile] = await d.select({ userId: aiTrainerProfiles.userId }).from(aiTrainerProfiles).where(eq(aiTrainerProfiles.userId, userId)).limit(1);
  const now = new Date();
  await d
    .update(aiPlans)
    .set({ checkedAt: now, grandfatheredAt: profile ? now : null, updatedAt: now })
    .where(eq(aiPlans.userId, userId));
  return (await getRow(userId))!;
}

const statusOf = (row: AiPlanRow | null): AiPlanView["status"] => (row && ["ACTIVE", "PAST_DUE", "CANCELED"].includes(row.status) ? (row.status as AiPlanView["status"]) : "NONE");

/** A bought plan counts while it is active, or while a payment is late but the month they already paid for has not ended. */
function paidNow(row: AiPlanRow | null, now = new Date()): boolean {
  if (!row?.plan) return false;
  if (row.status === "ACTIVE") return true;
  return row.status === "PAST_DUE" && !!row.periodEnd && row.periodEnd.getTime() > now.getTime();
}

/** What this person has, and why. Never throws: this is what the screens read. */
export async function aiPlanView(me: UserRow): Promise<AiPlanView> {
  const prices = AI_PLAN_CENTS;
  const eligible = isSoloUser(me) && !isMinorRow(me);
  const enforced = aiPlansEnforced();
  const none: AiPlanView = { enforced, eligible, trainer: false, assistant: false, trainerVia: "none", assistantVia: "none", plan: null, status: "NONE", periodEnd: null, cancelAtPeriodEnd: false, freeUntil: null, canManage: false, prices };
  if (!eligible) return none;
  const row = enforced ? await ensureChecked(me.id) : await getRow(me.id);
  const end = freeEnd(row);
  const free = !!end && end.getTime() > Date.now();
  const paid = paidNow(row);
  // The platform owner can exempt someone from paying for the AI trainer (Admin > Users); the assistant comes with it.
  const exempt = enforced && (await exemptNow("user", me.id, "ai_trainer"));
  const via = (feature: AiFeature): "paid" | "free" | "open" | "none" => {
    if (!enforced) return "open";
    if (paid && planGives(row?.plan, feature)) return "paid";
    if (free || exempt) return "free"; // the assistant comes with the AI trainer, so free trainer access includes it
    return "none";
  };
  const trainerVia = via("trainer");
  const assistantVia = via("assistant");
  return {
    enforced,
    eligible,
    trainer: trainerVia !== "none",
    assistant: assistantVia !== "none",
    trainerVia,
    assistantVia,
    plan: isAiPlanId(row?.plan) ? row.plan : null,
    status: statusOf(row),
    periodEnd: row?.periodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: !!row?.cancelAtPeriodEnd,
    freeUntil: end && free ? end.toISOString() : null,
    canManage: !!row?.stripeCustomerId,
    prices,
  };
}

/** Throws 402 (code ai_plan_required) unless this person has the feature. */
export async function requireAiAccess(me: UserRow, feature: AiFeature): Promise<void> {
  const v = await aiPlanView(me);
  if (v[feature]) return;
  const what = feature === "trainer" ? AI_PLAN_NAME.TRAINER : `${AI_PLAN_NAME.ASSISTANT} (part of the ${AI_PLAN_NAME.TRAINER} plan)`;
  throw new HttpError(402, `The ${what} is part of a paid plan. Choose a plan to unlock it.`, "ai_plan_required");
}

/* ---------------- Stripe: prices, checkout, plan changes, portal ---------------- */

const priceCache = new Map<string, string>();
const lookupKeyOf = (plan: AiPlanId) => `coachflow_ai_${plan.toLowerCase()}_${AI_PLAN_CENTS[plan]}_sgd`;

/** The Stripe price of a plan, made the first time it is needed (the same price is reused after that). */
async function priceFor(plan: AiPlanId): Promise<string> {
  const key = lookupKeyOf(plan);
  const cached = priceCache.get(key);
  if (cached) return cached;
  const s = stripe();
  const find = async () => (await s.prices.list({ lookup_keys: [key], active: true, limit: 1 })).data[0]?.id;
  let id = await find();
  if (!id) {
    const product = await s.products.create({ name: `CoachFlow ${AI_PLAN_NAME[plan]}`, metadata: { app: "coachflow", kind: "aiplan", plan } });
    try {
      id = (await s.prices.create({ product: product.id, currency: "sgd", unit_amount: AI_PLAN_CENTS[plan], recurring: { interval: "month" }, lookup_key: key, metadata: { kind: "aiplan", plan } })).id;
    } catch (e) {
      // Two people buying at the same moment: the other request made it first.
      id = await find();
      if (!id) throw e;
    }
  }
  priceCache.set(key, id);
  return id;
}

function requireSoloBuyer(me: UserRow): void {
  if (!isSoloUser(me)) throw badRequest("The AI plans are for people training on their own. Your coach or gym looks after your training.");
  if (isMinorRow(me)) throw badRequest("The AI plans aren't available under 18.");
}

/**
 * Starts buying the AI trainer plan. No one has a free trial, so the first charge is today. Someone who still has an older plan (the
 * AI assistant alone, or the bundle) and asks for this one is moved to it in place (the rest of the month is prorated) and `url` is null.
 */
export async function startAiPlanCheckout(me: UserRow, wanted: unknown, origin: string): Promise<{ url: string | null; changed: boolean; plan: AiPlanId }> {
  requireSoloBuyer(me);
  if (!isSoldAiPlan(wanted)) throw badRequest("Choose the AI trainer plan.");
  const row = await getOrCreateRow(me.id);
  const subscribed = !!row.stripeSubscriptionId && (row.status === "ACTIVE" || row.status === "PAST_DUE");
  if (subscribed) {
    const target: AiPlanId = wanted;
    if (target === row.plan) throw badRequest(`You already have the ${AI_PLAN_NAME[target]} plan.`);
    const s = stripe();
    const sub = await s.subscriptions.retrieve(row.stripeSubscriptionId!);
    const item = sub.items.data[0];
    if (!item) throw new HttpError(502, "Couldn't find your subscription at Stripe. Please try again.");
    await s.subscriptions.update(sub.id, {
      items: [{ id: item.id, price: await priceFor(target) }],
      proration_behavior: "create_prorations",
      cancel_at_period_end: false,
      metadata: { kind: "aiplan", userId: me.id, plan: target },
    });
    await (await db()).update(aiPlans).set({ plan: target, cancelAtPeriodEnd: false, updatedAt: new Date() }).where(eq(aiPlans.userId, me.id));
    return { url: null, changed: true, plan: target };
  }
  const meta = { kind: "aiplan", userId: me.id, plan: wanted };
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: await priceFor(wanted), quantity: 1 }],
    ...(row.stripeCustomerId ? { customer: row.stripeCustomerId } : { customer_email: me.email ?? undefined }),
    subscription_data: { metadata: meta },
    metadata: meta,
    client_reference_id: me.id,
    automatic_tax: { enabled: taxOn() },
    // {CHECKOUT_SESSION_ID} is filled in by Stripe: the page uses it to confirm the payment straight away (see confirmAiPlanSession).
    success_url: `${origin}/ai-trainer?plan=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/ai-trainer?plan=cancelled`,
  });
  if (!session.url) throw new HttpError(502, "Stripe didn't return a checkout page. Please try again.");
  return { url: session.url, changed: false, plan: wanted };
}

/**
 * Someone has just come back from Stripe Checkout. The webhook is what normally unlocks the plan, but it can arrive a few seconds after
 * they do (or be delayed), which left them on a locked page. So the page asks for this: it reads their Checkout session from Stripe and
 * unlocks the plan at once, with the same update the webhook makes (both can run, in any order, and give the same result).
 * Only the person's own paid session counts: its client reference and metadata must name them.
 */
export async function confirmAiPlanSession(me: UserRow, sessionId: unknown): Promise<{ confirmed: boolean }> {
  requireSoloBuyer(me);
  if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) throw badRequest("That payment couldn't be found.");
  let s: Stripe.Checkout.Session;
  try {
    s = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
  } catch (e) {
    const err = e as { code?: string; statusCode?: number };
    if (err.code === "resource_missing" || err.statusCode === 404) throw badRequest("That payment couldn't be found.");
    throw new HttpError(502, "We couldn't reach Stripe just now. Please try again in a moment.");
  }
  if (s.client_reference_id !== me.id || s.metadata?.kind !== "aiplan" || s.metadata?.userId !== me.id) throw forbidden("That payment isn't yours.");
  if (s.mode !== "subscription" || s.status !== "complete" || s.payment_status === "unpaid") return { confirmed: false };
  const sub = s.subscription && typeof s.subscription === "object" ? (s.subscription as Stripe.Subscription) : null;
  const status = sub ? ourStatus(sub.status) : "ACTIVE";
  if (status !== "ACTIVE" && status !== "PAST_DUE") return { confirmed: false };
  const plan = s.metadata.plan;
  const item = sub?.items?.data?.[0] as { current_period_end?: number } | undefined;
  await getOrCreateRow(me.id);
  await (await db())
    .update(aiPlans)
    .set({
      stripeCustomerId: idOf(s.customer),
      stripeSubscriptionId: sub?.id ?? idOf(s.subscription),
      status,
      ...(isAiPlanId(plan) ? { plan } : {}),
      ...(item?.current_period_end ? { periodEnd: new Date(item.current_period_end * 1000) } : {}),
      cancelAtPeriodEnd: !!sub?.cancel_at_period_end,
      updatedAt: new Date(),
    })
    .where(eq(aiPlans.userId, me.id));
  return { confirmed: true };
}

export async function openAiPlanPortal(me: UserRow, origin: string): Promise<string> {
  requireSoloBuyer(me);
  const row = await getRow(me.id);
  if (!row?.stripeCustomerId) throw badRequest("You don't have a plan yet. Choose one first.");
  const session = await stripe().billingPortal.sessions.create({ customer: row.stripeCustomerId, return_url: `${origin}/ai-trainer` });
  return session.url;
}

/* ---------------- Stripe webhooks ---------------- */

const ourStatus = (s: string): AiPlanRow["status"] | null => (s === "active" || s === "trialing" ? "ACTIVE" : s === "past_due" || s === "unpaid" ? "PAST_DUE" : s === "canceled" ? "CANCELED" : null);
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : ((v as { id?: string } | null)?.id ?? null));

type Obj = { metadata?: Record<string, string> | null; customer?: unknown; id?: string; status?: string; mode?: string; subscription?: unknown; cancel_at_period_end?: boolean; items?: { data: { current_period_end?: number; price?: { id?: string; lookup_key?: string | null; unit_amount?: number | null } }[] } };

/** Whose AI plan an event is about: the user id Checkout / the subscription carries, else the Stripe customer we saved. */
async function userIdFor(obj: Obj): Promise<string | null> {
  if (obj.metadata?.kind === "aiplan" && obj.metadata.userId) return obj.metadata.userId;
  const cust = idOf(obj.customer);
  if (!cust) return null;
  const d = await db();
  const [row] = await d.select({ userId: aiPlans.userId }).from(aiPlans).where(eq(aiPlans.stripeCustomerId, cust)).limit(1);
  return row?.userId ?? null;
}

/** Applies one verified Stripe event if it is about someone's AI plan. Null = not ours (the caller tries the next handler). */
export async function handleAiPlanEvent(event: Stripe.Event): Promise<boolean | null> {
  const obj = event.data.object as unknown as Obj;
  const userId = await userIdFor(obj);
  if (!userId) return null;
  const d = await db();
  await getOrCreateRow(userId);
  const now = new Date();
  switch (event.type) {
    case "checkout.session.completed": {
      if (obj.mode !== "subscription") return false;
      const plan = obj.metadata?.plan;
      await d
        .update(aiPlans)
        .set({ stripeCustomerId: idOf(obj.customer), stripeSubscriptionId: idOf(obj.subscription), status: "ACTIVE", ...(isAiPlanId(plan) ? { plan } : {}), updatedAt: now })
        .where(eq(aiPlans.userId, userId));
      return true;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const status = ourStatus(String(obj.status));
      const item = obj.items?.data[0];
      const plan = obj.metadata?.plan;
      await d
        .update(aiPlans)
        .set({
          stripeCustomerId: idOf(obj.customer),
          stripeSubscriptionId: obj.id ?? null,
          ...(status ? { status } : {}),
          ...(isAiPlanId(plan) ? { plan } : {}),
          periodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
          cancelAtPeriodEnd: !!obj.cancel_at_period_end,
          updatedAt: now,
        })
        .where(eq(aiPlans.userId, userId));
      return true;
    }
    case "customer.subscription.deleted": {
      await d.update(aiPlans).set({ status: "CANCELED", periodEnd: now, cancelAtPeriodEnd: false, updatedAt: now }).where(eq(aiPlans.userId, userId));
      return true;
    }
    case "invoice.payment_failed": {
      await d.update(aiPlans).set({ status: "PAST_DUE", updatedAt: now }).where(eq(aiPlans.userId, userId));
      return true;
    }
    default:
      return false;
  }
}
