import "server-only";
import { and, eq } from "drizzle-orm";
import type Stripe from "stripe";
import { claudeViaFor, planPaid, VOICE_PLAN_CENTS, VOICE_PLAN_NAME, money, type PlanState, type VoiceAccessView, type VoicePlanKind } from "@/lib/voicePlan";
import { aiPlansEnforced, aiPlanView } from "./aiPlan";
import { isSoloUser } from "./aiTrainer";
import { stripe, taxOn } from "./billing";
import { db } from "./db";
import { exemptNow } from "./exemptionCheck";
import { notify } from "./groups";
import { membershipOf } from "./gymOrg";
import { badRequest, forbidden, HttpError } from "./http";
import { gymMembers, voicePlans, type UserRow, type VoicePlanRow } from "./schema";

/*
 * The voice assistant's AI part for coaches and gyms (rules in lib/voicePlan.ts). S$10 a month for a coach, S$10 a month for a gym
 * (covers everyone in it). One Stripe subscription per coach or per gym, on the CoachFlow account. Nothing is charged, and nobody gets
 * the AI part, until the owner switches paid AI features on (AI_PLANS_ENFORCED=1), the same switch as the solo AI plans.
 */

async function rowOf(ownerKey: string): Promise<VoicePlanRow | null> {
  const d = await db();
  const [r] = await d.select().from(voicePlans).where(eq(voicePlans.ownerKey, ownerKey)).limit(1);
  return r ?? null;
}

async function ensureRow(ownerKey: string, kind: VoicePlanKind): Promise<VoicePlanRow> {
  const have = await rowOf(ownerKey);
  if (have) return have;
  const d = await db();
  await d.insert(voicePlans).values({ ownerKey, kind }).onConflictDoNothing();
  return (await rowOf(ownerKey))!;
}

const stateOf = (r: VoicePlanRow | null): PlanState | null =>
  r ? { status: (["ACTIVE", "PAST_DUE", "CANCELED"].includes(r.status) ? r.status : "NONE") as PlanState["status"], periodEnd: r.periodEnd?.toISOString() ?? null, cancelAtPeriodEnd: r.cancelAtPeriodEnd, canManage: !!r.stripeCustomerId } : null;

const isStaff = (me: UserRow) => me.role === "COACH" || me.role === "OWNER";

/** The person's gym when they are an active member of a gym that is switched on. */
async function activeGym(me: UserRow) {
  const m = await membershipOf(me.id);
  return m && m.member.status === "ACTIVE" && m.gym.status === "ACTIVE" ? m : null;
}

/** What this person gets from the voice assistant, and why. Never throws: the screens and the route read it. */
export async function voiceAccess(me: UserRow): Promise<VoiceAccessView> {
  const enforced = aiPlansEnforced();
  const base = { basic: true as const, enforced, prices: VOICE_PLAN_CENTS, coachPlan: null, gymPlan: null, gym: null, canBuy: null };
  if (isSoloUser(me)) {
    const v = await aiPlanView(me);
    const ok = v.assistantVia === "paid" || v.assistantVia === "free";
    return { ...base, speaker: "solo", claude: ok, claudeVia: ok ? (v.assistantVia === "paid" ? "solo" : "free") : "none" };
  }
  if (!isStaff(me)) return { ...base, speaker: "client", claude: false, claudeVia: "none" };
  const m = await activeGym(me);
  const gymRow = m ? await rowOf(m.gym.id) : null;
  const coachRow = await rowOf(me.id);
  // An exemption from the platform owner (Admin > Users) counts as paid.
  const gymPaid = planPaid(gymRow) || (!!m && enforced && (await exemptNow("gym", m.gym.id, "voice")));
  const coachPaid = planPaid(coachRow) || (enforced && (await exemptNow("user", me.id, "voice")));
  const via = claudeViaFor({ enforced, isAppOwner: me.role === "OWNER", gymPaid, coachPaid });
  const gym = m
    ? { name: m.gym.name, today: m.perms.includes("schedule.view"), classes: m.perms.includes("schedule.view"), performance: m.perms.includes("hours.view"), money: m.isOwner }
    : null;
  return {
    ...base,
    speaker: "coach",
    claude: via !== "none",
    claudeVia: via,
    gym: gym && (gym.today || gym.performance || gym.money) ? gym : null,
    canBuy: enforced && via === "none" ? (m?.isOwner ? "GYM" : "COACH") : null,
    coachPlan: stateOf(coachRow),
    gymPlan: m ? stateOf(gymRow) : null,
  };
}

/* ---------------- Stripe: prices, checkout, portal ---------------- */
const priceCache = new Map<VoicePlanKind, string>();
const lookupKeyOf = (kind: VoicePlanKind) => `coachflow_voice_${kind.toLowerCase()}_${VOICE_PLAN_CENTS[kind]}_sgd`;

/** The Stripe price of a plan, made the first time it is needed. */
async function priceFor(kind: VoicePlanKind): Promise<string> {
  const cached = priceCache.get(kind);
  if (cached) return cached;
  const s = stripe();
  const key = lookupKeyOf(kind);
  const find = async () => (await s.prices.list({ lookup_keys: [key], active: true, limit: 1 })).data[0]?.id;
  let id = await find();
  if (!id) {
    const product = await s.products.create({ name: `CoachFlow ${VOICE_PLAN_NAME[kind]}`, metadata: { app: "coachflow", kind: "voiceplan", plan: kind } });
    try {
      id = (await s.prices.create({ product: product.id, currency: "sgd", unit_amount: VOICE_PLAN_CENTS[kind], recurring: { interval: "month" }, lookup_key: key, metadata: { kind: "voiceplan", plan: kind } })).id;
    } catch (e) {
      id = await find();
      if (!id) throw e;
    }
  }
  priceCache.set(kind, id);
  return id;
}

/** Whose plan this person may buy or manage: their own (coach) or their gym's (gym owner only). */
async function buyerKey(me: UserRow, kind: VoicePlanKind): Promise<{ ownerKey: string; returnPath: string }> {
  if (!isStaff(me)) throw forbidden("The voice assistant's AI plan is for coaches and gyms.");
  if (kind === "GYM") {
    const m = await activeGym(me);
    if (!m || !m.isOwner) throw forbidden("Only the gym's owner can buy the plan for the whole gym.");
    return { ownerKey: m.gym.id, returnPath: "/gym-admin" };
  }
  return { ownerKey: me.id, returnPath: "/trainer" };
}

export async function startVoiceCheckout(me: UserRow, kindRaw: unknown, origin: string): Promise<string> {
  const kind: VoicePlanKind = kindRaw === "GYM" ? "GYM" : "COACH";
  if (!aiPlansEnforced()) throw badRequest("The voice assistant's AI plans aren't on sale yet.");
  const { ownerKey, returnPath } = await buyerKey(me, kind);
  const access = await voiceAccess(me);
  if (kind === "COACH" && access.claudeVia === "gym") throw badRequest("Your gym already covers the voice assistant's AI for you.");
  if (access.claudeVia === "owner") throw badRequest("You own CoachFlow: the AI part is already on for you.");
  const row = await ensureRow(ownerKey, kind);
  if (planPaid(row)) throw badRequest(kind === "GYM" ? "Your gym already has the plan." : "You already have the plan.");
  const meta = { kind: "voiceplan", ownerKey, plan: kind };
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: await priceFor(kind), quantity: 1 }],
    ...(row.stripeCustomerId ? { customer: row.stripeCustomerId } : { customer_email: me.email ?? undefined }),
    subscription_data: { metadata: meta },
    metadata: meta,
    client_reference_id: ownerKey,
    automatic_tax: { enabled: taxOn() },
    success_url: `${origin}${returnPath}?voice=success`,
    cancel_url: `${origin}${returnPath}?voice=cancelled`,
  });
  if (!session.url) throw new HttpError(502, "Stripe didn't return a checkout page. Please try again.");
  return session.url;
}

export async function openVoicePortal(me: UserRow, kindRaw: unknown, origin: string): Promise<string> {
  const kind: VoicePlanKind = kindRaw === "GYM" ? "GYM" : "COACH";
  const { ownerKey, returnPath } = await buyerKey(me, kind);
  const row = await rowOf(ownerKey);
  if (!row?.stripeCustomerId) throw badRequest("There's no plan to manage yet.");
  return (await stripe().billingPortal.sessions.create({ customer: row.stripeCustomerId, return_url: `${origin}${returnPath}` })).url;
}

/* ---------------- A paying gym covers its coaches ---------------- */
/** A coach whose gym pays: their own S$10 plan stops renewing at the end of the month they paid for, and they are told. Never throws. */
export async function coverCoachVoice(coachId: string, gymId: string): Promise<void> {
  try {
    if (!planPaid(await rowOf(gymId))) return;
    const own = await rowOf(coachId);
    if (!own?.stripeSubscriptionId || own.cancelAtPeriodEnd || !planPaid(own)) return;
    await stripe().subscriptions.update(own.stripeSubscriptionId, { cancel_at_period_end: true });
    const d = await db();
    await d.update(voicePlans).set({ cancelAtPeriodEnd: true, updatedAt: new Date() }).where(eq(voicePlans.ownerKey, coachId));
    await notify([coachId], "voice_covered", { title: "Your gym now covers the voice assistant's AI", body: `You won't be charged your own ${money(VOICE_PLAN_CENTS.COACH)} again: it stops at the end of the month you already paid for.`, link: "/trainer" }, { email: false });
  } catch (e) {
    console.error("cover coach voice failed", e instanceof Error ? e.message : e);
  }
}

async function coverGymVoice(gymId: string): Promise<void> {
  const d = await db();
  const members = await d.select({ userId: gymMembers.userId }).from(gymMembers).where(and(eq(gymMembers.gymId, gymId), eq(gymMembers.status, "ACTIVE")));
  for (const m of members) await coverCoachVoice(m.userId, gymId);
}

/* ---------------- Stripe webhooks ---------------- */
const ourStatus = (s: string): string | null => (s === "active" || s === "trialing" ? "ACTIVE" : s === "past_due" || s === "unpaid" ? "PAST_DUE" : s === "canceled" ? "CANCELED" : null);
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : ((v as { id?: string } | null)?.id ?? null));
type Obj = { metadata?: Record<string, string> | null; customer?: unknown; id?: string; status?: string; mode?: string; subscription?: unknown; cancel_at_period_end?: boolean; items?: { data: { current_period_end?: number }[] } };

async function ownerKeyFor(obj: Obj): Promise<{ key: string; kind: VoicePlanKind } | null> {
  if (obj.metadata?.kind === "voiceplan" && obj.metadata.ownerKey) return { key: obj.metadata.ownerKey, kind: obj.metadata.plan === "GYM" ? "GYM" : "COACH" };
  const cust = idOf(obj.customer);
  if (!cust) return null;
  const d = await db();
  const [r] = await d.select({ key: voicePlans.ownerKey, kind: voicePlans.kind }).from(voicePlans).where(eq(voicePlans.stripeCustomerId, cust)).limit(1);
  return r ? { key: r.key, kind: r.kind === "GYM" ? "GYM" : "COACH" } : null;
}

/** Applies one verified Stripe event if it is about a coach's or gym's voice plan. Null = not ours. */
export async function handleVoicePlanEvent(event: Stripe.Event): Promise<boolean | null> {
  const obj = event.data.object as unknown as Obj;
  const owner = await ownerKeyFor(obj);
  if (!owner) return null;
  const before = await ensureRow(owner.key, owner.kind);
  const wasPaid = planPaid(before);
  const d = await db();
  const now = new Date();
  let handled = true;
  switch (event.type) {
    case "checkout.session.completed":
      if (obj.mode !== "subscription") return false;
      await d.update(voicePlans).set({ stripeCustomerId: idOf(obj.customer), stripeSubscriptionId: idOf(obj.subscription), status: "ACTIVE", updatedAt: now }).where(eq(voicePlans.ownerKey, owner.key));
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const status = ourStatus(String(obj.status));
      const end = obj.items?.data[0]?.current_period_end;
      await d
        .update(voicePlans)
        .set({ stripeCustomerId: idOf(obj.customer), stripeSubscriptionId: obj.id ?? before.stripeSubscriptionId, ...(status ? { status } : {}), periodEnd: end ? new Date(end * 1000) : before.periodEnd, cancelAtPeriodEnd: !!obj.cancel_at_period_end, updatedAt: now })
        .where(eq(voicePlans.ownerKey, owner.key));
      break;
    }
    case "customer.subscription.deleted":
      await d.update(voicePlans).set({ status: "CANCELED", periodEnd: now, cancelAtPeriodEnd: false, updatedAt: now }).where(eq(voicePlans.ownerKey, owner.key));
      break;
    case "invoice.payment_failed":
      await d.update(voicePlans).set({ status: "PAST_DUE", updatedAt: now }).where(eq(voicePlans.ownerKey, owner.key));
      break;
    default:
      handled = false;
  }
  // A gym has just started paying: its coaches' own plans stop renewing, so nobody pays twice.
  if (handled && owner.kind === "GYM" && !wasPaid && planPaid(await rowOf(owner.key))) await coverGymVoice(owner.key);
  return handled;
}
