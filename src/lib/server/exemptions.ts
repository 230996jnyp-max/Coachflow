import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, lte } from "drizzle-orm";
import { addDays, TRIAL_DAYS } from "@/lib/billing";
import { dayOfUntil, EXEMPT_ITEMS, EXEMPT_LABEL, isExemptItem, untilFromDay, type ExemptAudience, type ExemptItem, type ExemptSubjectKind } from "@/lib/exemptions";
import { isMinorRow } from "./accounts";
import { coveredByGym, ensureBilling, forgetBillingCache, getBilling, setExempt, stripe, stripeReady } from "./billing";
import { db } from "./db";
import { notify } from "./groups";
import { ensureGymBilling, forgetGymPlan } from "./gymPlan";
import { badRequest, notFound } from "./http";
import { aiPlans, coachBilling, gymBilling, gymOrgs, users, voicePlans, type UserRow } from "./schema";
import { paymentExemptionLog, paymentExemptions, type PaymentExemptionRow } from "./schemaExemptions";

/*
 * The platform owner exempts a coach, a gym or a solo user from paying, item by item (Admin > Users), with an optional end date and a
 * private note. Rules:
 * - Coach: their coach subscription (coach_billing.exempt, the same switch as "Exempt / Beta Lifetime Access") and the S$10 voice add-on.
 * - Gym: the gym plan (gym_billing.exempt) and the gym's S$10 voice add-on.
 * - Solo: the app after the free month (users.trial_ends_at cleared) and the S$30 AI trainer plan (AI assistant included).
 * - Someone already paying for that item: their Stripe subscription is set to stop at the end of the month they've paid for, so they are
 *   never charged again and nothing is refunded. If the exemption ends before that month does, the subscription is set to carry on.
 * - When it is switched off or its end date passes, normal pricing is back: what was left of a free month carries on, and anyone who
 *   never had a free month gets one first (as the coach switch always did). The person gets a heads-up a week before a date ends.
 * - The person is told (in the app and by email) when it starts, changes date, and ends. The note stays private. Every change is logged.
 */

const DAY = 86_400_000;
const newId = () => `xl_${randomUUID().replace(/-/g, "").slice(0, 24)}`;

export interface ExemptSubject {
  kind: ExemptSubjectKind;
  id: string;
  audience: ExemptAudience;
  name: string;
  /** Who is told about changes: the person, or the gym's owner. */
  notifyId: string;
  /** Items that can be exempted for this subject. */
  items: ExemptItem[];
  /** For a person: their row. */
  user?: UserRow;
  gym?: { id: string; name: string; ownerId: string; trialEndsAt: Date | null };
}

/** Works out who this is and which items apply. Clients of a coach (their coach pays) and unknown ids are refused. */
export async function subjectOf(kind: unknown, id: unknown): Promise<ExemptSubject> {
  if (typeof id !== "string" || !id) throw badRequest("Choose who this is for.");
  const d = await db();
  if (kind === "gym") {
    const [g] = await d.select({ id: gymOrgs.id, name: gymOrgs.name, ownerId: gymOrgs.ownerId, trialEndsAt: gymOrgs.trialEndsAt }).from(gymOrgs).where(eq(gymOrgs.id, id)).limit(1);
    if (!g) throw notFound("Gym not found.");
    return { kind: "gym", id, audience: "gym", name: g.name, notifyId: g.ownerId, items: EXEMPT_ITEMS.gym, gym: g };
  }
  if (kind !== "user") throw badRequest("Choose a person or a gym.");
  const [u] = await d.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) throw notFound("Account not found.");
  if (u.role === "COACH" || u.role === "OWNER") return { kind: "user", id, audience: "coach", name: u.name ?? u.username, notifyId: u.id, items: EXEMPT_ITEMS.coach, user: u };
  if (u.role === "CLIENT" && !u.coachId) {
    // Under-18s can't have the AI trainer, so there is nothing to exempt there.
    const items = EXEMPT_ITEMS.solo.filter((i) => i !== "ai_trainer" || !isMinorRow(u));
    return { kind: "user", id, audience: "solo", name: u.name ?? u.username, notifyId: u.id, items, user: u };
  }
  throw badRequest("Clients don't pay CoachFlow: their coach's plan covers them. Exempt the coach instead.");
}

/* ---------------- The Stripe subscription behind each item ---------------- */
interface Sub {
  id: string;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  status: string;
}
async function subOf(s: ExemptSubject, item: ExemptItem): Promise<Sub | null> {
  const d = await db();
  let r: { stripeSubscriptionId: string | null; periodEnd: Date | null; cancelAtPeriodEnd: boolean; status: string } | undefined;
  if (item === "plan" && s.kind === "user") r = (await getBilling(s.id)) ?? undefined;
  else if (item === "plan") [r] = await d.select().from(gymBilling).where(eq(gymBilling.gymId, s.id)).limit(1);
  else if (item === "voice") [r] = await d.select().from(voicePlans).where(eq(voicePlans.ownerKey, s.id)).limit(1);
  else if (item === "ai_trainer") [r] = await d.select().from(aiPlans).where(eq(aiPlans.userId, s.id)).limit(1);
  if (!r?.stripeSubscriptionId) return null;
  return { id: r.stripeSubscriptionId, periodEnd: r.periodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd, status: r.status };
}
/** A subscription that will still charge (or is in its paid month): not already cancelled. */
const live = (sub: Sub | null): sub is Sub => !!sub && sub.status !== "CANCELED";

async function setCancelFlag(s: ExemptSubject, item: ExemptItem, flag: boolean): Promise<void> {
  const d = await db();
  const set = { cancelAtPeriodEnd: flag, updatedAt: new Date() };
  if (item === "plan" && s.kind === "user") await d.update(coachBilling).set(set).where(eq(coachBilling.coachId, s.id));
  else if (item === "plan") await d.update(gymBilling).set(set).where(eq(gymBilling.gymId, s.id));
  else if (item === "voice") await d.update(voicePlans).set(set).where(eq(voicePlans.ownerKey, s.id));
  else if (item === "ai_trainer") await d.update(aiPlans).set(set).where(eq(aiPlans.userId, s.id));
}

/** Sets a paying subscription to stop (or carry on) at the end of its paid month. Returns a line for the owner, or null if nothing to do. */
async function steerSub(s: ExemptSubject, item: ExemptItem, stop: boolean, sub: Sub): Promise<{ ok: boolean; text: string }> {
  const when = sub.periodEnd ? sub.periodEnd.toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Singapore" }) : "the end of the paid month";
  if (!stripeReady()) return { ok: false, text: `Stripe isn't connected here, so their subscription wasn't changed. ${stop ? "Cancel it at period end" : "Resume it"} in the Stripe dashboard.` };
  try {
    await stripe().subscriptions.update(sub.id, { cancel_at_period_end: stop });
    await setCancelFlag(s, item, stop);
    return { ok: true, text: stop ? `Their subscription stops on ${when}, so they won't be charged again.` : `Their subscription carries on past ${when}.` };
  } catch (e) {
    console.error("exemption: stripe update failed", e);
    return { ok: false, text: `Stripe didn't accept the change, so ${stop ? "cancel their subscription at period end" : "resume their subscription"} in the Stripe dashboard.` };
  }
}

/* ---------------- What is on now ---------------- */
export interface ExemptItemView {
  item: ExemptItem;
  name: string;
  detail: string;
  on: boolean;
  /** "admin": set here (with its date and note). "signup": free from when they joined (an owner-added account, or a gym made free). */
  source: "admin" | "signup" | null;
  until: string | null;
  /** The last free day (YYYY-MM-DD, Singapore), for the date box. */
  untilDay: string | null;
  note: string;
  setAt: string | null;
  /** Paying for it now through Stripe. */
  paying: { periodEnd: string | null; stopping: boolean } | null;
  /** A plain line on anything unusual (e.g. a gym covers this coach). */
  hint?: string;
}

async function rowsOf(kind: ExemptSubjectKind, id: string): Promise<PaymentExemptionRow[]> {
  const d = await db();
  return d.select().from(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, kind), eq(paymentExemptions.subjectId, id)));
}

/** Free without an exemption row: coaches the owner added, gyms made free, solo users with no free-month end. */
async function signupFree(s: ExemptSubject, item: ExemptItem): Promise<boolean> {
  if (item === "plan" && s.kind === "user") return !!(await getBilling(s.id))?.exempt;
  if (item === "plan" && s.gym) {
    const sub = await subOf(s, item);
    return s.gym.trialEndsAt === null && !sub;
  }
  if (item === "app" && s.user) return s.user.trialEndsAt === null;
  return false;
}

export async function exemptionView(s: ExemptSubject, now = new Date()): Promise<{ items: ExemptItemView[]; log: ExemptLogView[] }> {
  const rows = await rowsOf(s.kind, s.id);
  const items: ExemptItemView[] = [];
  for (const item of s.items) {
    const label = EXEMPT_LABEL[s.audience][item]!;
    const row = rows.find((r) => r.item === item && (!r.until || r.until.getTime() > now.getTime()));
    const sub = await subOf(s, item);
    const fromSignup = !row && (await signupFree(s, item));
    let hint: string | undefined;
    if (s.user?.role === "OWNER" && item === "plan") hint = "You never pay for your own coaching.";
    else if (item === "plan" && s.audience === "coach" && (await coveredByGym(s.id))) hint = "Their gym's plan covers them right now.";
    items.push({
      item,
      name: label.name,
      detail: label.detail,
      on: !!row || fromSignup || (s.user?.role === "OWNER" && item === "plan"),
      source: row ? "admin" : fromSignup ? "signup" : null,
      until: row?.until?.toISOString() ?? null,
      untilDay: row?.until ? dayOfUntil(row.until) : null,
      note: row?.note ?? "",
      setAt: row?.setAt.toISOString() ?? null,
      paying: live(sub) ? { periodEnd: sub.periodEnd?.toISOString() ?? null, stopping: sub.cancelAtPeriodEnd } : null,
      ...(hint ? { hint } : {}),
    });
  }
  return { items, log: await logOf(s.kind, s.id) };
}

export interface ExemptLogView {
  id: string;
  item: ExemptItem;
  action: "on" | "changed" | "off" | "ended";
  until: string | null;
  note: string;
  by: string;
  at: string;
}
async function logOf(kind: ExemptSubjectKind, id: string): Promise<ExemptLogView[]> {
  const d = await db();
  const rows = await d
    .select()
    .from(paymentExemptionLog)
    .where(and(eq(paymentExemptionLog.subjectKind, kind), eq(paymentExemptionLog.subjectId, id)))
    .orderBy(desc(paymentExemptionLog.at))
    .limit(50);
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((a) => a !== "system"))];
  const names = actorIds.length ? await d.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, actorIds)) : [];
  return rows.map((r) => ({
    id: r.id,
    item: r.item as ExemptItem,
    action: r.action as ExemptLogView["action"],
    until: r.until?.toISOString() ?? null,
    note: r.note,
    by: r.actorId === "system" ? "End date passed" : (names.find((n) => n.id === r.actorId)?.name ?? "Platform owner"),
    at: r.at.toISOString(),
  }));
}

/** Every exemption set here that is still running, for the badges on the Users list. */
export async function activeExemptions(now = new Date()): Promise<{ subjectKind: ExemptSubjectKind; subjectId: string; item: ExemptItem; until: string | null }[]> {
  const d = await db();
  const rows = await d.select().from(paymentExemptions);
  return rows
    .filter((r) => !r.until || r.until.getTime() > now.getTime())
    .map((r) => ({ subjectKind: r.subjectKind as ExemptSubjectKind, subjectId: r.subjectId, item: r.item as ExemptItem, until: r.until?.toISOString() ?? null }));
}

/* ---------------- Switching it on, changing it, switching it off ---------------- */
async function log(s: ExemptSubject, item: ExemptItem, action: ExemptLogView["action"], until: Date | null, note: string, actorId: string, at: Date) {
  const d = await db();
  await d.insert(paymentExemptionLog).values({ id: newId(), subjectKind: s.kind, subjectId: s.id, item, action, until, note, actorId, at });
}

const fmtDay = (until: Date) => until.toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Singapore" });
/** The last free day, for the person: the day before the moment it ends. */
const lastDay = (until: Date) => fmtDay(new Date(until.getTime() - 1));
const linkFor = (s: ExemptSubject, item: ExemptItem) => (s.kind === "gym" ? "/gym-admin" : item === "ai_trainer" ? "/ai-trainer" : item === "app" ? "/home" : "/settings");
const thingFor = (s: ExemptSubject, item: ExemptItem) => {
  const n = EXEMPT_LABEL[s.audience][item]!.name;
  return s.kind === "gym" ? `${s.name}'s ${n.replace(/^Gym /, "").toLowerCase()}` : item === "app" ? "CoachFlow" : `the ${n.toLowerCase().replace(/^ai/, "AI")}`;
};

/** Turns the item's free access on in the data it lives in. */
async function applyOn(s: ExemptSubject, item: ExemptItem, now: Date): Promise<{ prevEnd: Date | null }> {
  const d = await db();
  if (item === "plan" && s.kind === "user") {
    await setExempt(s.id, true, now);
  } else if (item === "plan" && s.gym) {
    await ensureGymBilling(s.id);
    await d.update(gymBilling).set({ exempt: true, updatedAt: now }).where(eq(gymBilling.gymId, s.id));
    forgetGymPlan(s.id);
  } else if (item === "app" && s.user) {
    const prevEnd = s.user.trialEndsAt;
    await d.update(users).set({ trialEndsAt: null }).where(eq(users.id, s.id));
    return { prevEnd };
  }
  return { prevEnd: null };
}

/** Puts normal pricing back: what was left of a free month carries on; anyone who never had one gets one first. */
async function applyOff(s: ExemptSubject, item: ExemptItem, row: PaymentExemptionRow | null, now: Date): Promise<void> {
  const d = await db();
  if (item === "plan" && s.kind === "user") {
    if (s.user?.role === "OWNER") return;
    await ensureBilling({ id: s.id });
    await setExempt(s.id, false, now);
    forgetBillingCache(s.id);
  } else if (item === "plan" && s.gym) {
    await ensureGymBilling(s.id);
    await d.update(gymBilling).set({ exempt: false, updatedAt: now }).where(eq(gymBilling.gymId, s.id));
    const sub = await subOf(s, item);
    if (s.gym.trialEndsAt === null && !sub) await d.update(gymOrgs).set({ trialEndsAt: addDays(now, TRIAL_DAYS) }).where(eq(gymOrgs.id, s.id));
    forgetGymPlan(s.id);
  } else if (item === "app" && s.user) {
    const prev = row?.prevEnd ?? null;
    const end = !prev ? addDays(now, TRIAL_DAYS) : prev.getTime() > now.getTime() ? prev : now;
    await d.update(users).set({ trialEndsAt: end }).where(eq(users.id, s.id));
  }
}

export interface ExemptChange {
  on: boolean;
  /** Lines for the owner about Stripe and what the person was told. */
  notes: string[];
}

/**
 * The owner sets one item: on (with an optional end day, YYYY-MM-DD, and a private note) or off. Calling it again while on changes
 * the end date or note. `actorId` is the owner's id, or "system" when an end date passes.
 */
export async function setExemption(
  actorId: string,
  s: ExemptSubject,
  itemRaw: unknown,
  input: { on: boolean; untilDay?: unknown; note?: unknown; ended?: boolean },
  now = new Date(),
): Promise<ExemptChange> {
  if (!isExemptItem(itemRaw) || !s.items.includes(itemRaw)) throw badRequest("That isn't something this account pays for.");
  const item = itemRaw;
  if (s.user?.role === "OWNER" && item === "plan") throw badRequest("You never pay for your own coaching, so there is nothing to change.");
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 200) : "";
  const d = await db();
  const [row] = await d
    .select()
    .from(paymentExemptions)
    .where(and(eq(paymentExemptions.subjectKind, s.kind), eq(paymentExemptions.subjectId, s.id), eq(paymentExemptions.item, item)))
    .limit(1);
  const current = row && (!row.until || row.until.getTime() > now.getTime() || input.ended) ? row : null;
  const notes: string[] = [];
  const thing = thingFor(s, item);
  const link = linkFor(s, item);

  if (input.on) {
    let until: Date | null;
    try {
      until = untilFromDay(input.untilDay, now);
    } catch (e) {
      throw badRequest((e as Error).message);
    }
    const sub = await subOf(s, item);
    if (current) {
      const dateChanged = (current.until?.getTime() ?? null) !== (until?.getTime() ?? null);
      if (!dateChanged && current.note === note) return { on: true, notes: ["Nothing changed."] };
      await d
        .update(paymentExemptions)
        .set({ until, note, setBy: actorId, setAt: now, ...(dateChanged ? { warnedAt: null } : {}) })
        .where(and(eq(paymentExemptions.subjectKind, s.kind), eq(paymentExemptions.subjectId, s.id), eq(paymentExemptions.item, item)));
      await log(s, item, "changed", until, note, actorId, now);
      if (dateChanged) {
        await notify([s.notifyId], "exemption", {
          title: until ? "Your free access has a new end date" : "Your free access no longer ends",
          body: until ? `You have ${thing} free until ${lastDay(until)}. After that it's back to the usual price.` : `You have ${thing} free, with no end date.`,
          link,
        });
        notes.push("They were told about the new end date.");
      }
      return { on: true, notes };
    }
    // New exemption (an earlier one that ran out is replaced).
    if (row) await d.delete(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, s.kind), eq(paymentExemptions.subjectId, s.id), eq(paymentExemptions.item, item)));
    const { prevEnd } = await applyOn(s, item, now);
    let stoppedSub: string | null = null;
    if (live(sub) && !sub.cancelAtPeriodEnd) {
      const r = await steerSub(s, item, true, sub);
      if (r.ok) stoppedSub = sub.id;
      notes.push(r.text);
    }
    await d.insert(paymentExemptions).values({ subjectKind: s.kind, subjectId: s.id, item, until, note, setBy: actorId, setAt: now, prevEnd, stoppedSub });
    await log(s, item, "on", until, note, actorId, now);
    await notify([s.notifyId], "exemption", {
      title: "You have free access",
      body: until ? `CoachFlow has made ${thing} free for you until ${lastDay(until)}.` : `CoachFlow has made ${thing} free for you, with no end date.`,
      link,
    });
    notes.push("They were told in the app and by email.");
    return { on: true, notes };
  }

  // Off (by the owner, or the end date passed).
  const fromSignup = !current && (await signupFree(s, item));
  if (!current && !fromSignup) {
    if (row) await d.delete(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, s.kind), eq(paymentExemptions.subjectId, s.id), eq(paymentExemptions.item, item)));
    return { on: false, notes: ["It was already off."] };
  }
  await applyOff(s, item, current, now);
  if (current?.stoppedSub) {
    const sub = await subOf(s, item);
    if (sub && sub.id === current.stoppedSub && sub.cancelAtPeriodEnd && sub.periodEnd && sub.periodEnd.getTime() > now.getTime() && sub.status !== "CANCELED") {
      notes.push((await steerSub(s, item, false, sub)).text);
    }
  }
  if (row) await d.delete(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, s.kind), eq(paymentExemptions.subjectId, s.id), eq(paymentExemptions.item, item)));
  await log(s, item, input.ended ? "ended" : "off", null, current?.note ?? "", actorId, now);
  await notify([s.notifyId], "exemption", {
    title: "Your free access has ended",
    body: `${thing.charAt(0).toUpperCase()}${thing.slice(1)} is back to the usual price. Anything left of a free month carries on, and you can subscribe whenever you're ready.`,
    link,
  });
  notes.push("They were told it has ended.");
  return { on: false, notes };
}

/* ---------------- The daily job ---------------- */
/** Ends exemptions whose date has passed, and gives a week's heads-up before one ends. Run by the daily billing cron. */
export async function sweepExemptions(now = new Date()): Promise<{ ended: number; warned: number }> {
  const d = await db();
  let ended = 0;
  let warned = 0;
  for (const r of await d.select().from(paymentExemptions).where(and(isNotNull(paymentExemptions.until), lte(paymentExemptions.until, now)))) {
    try {
      const s = await subjectOf(r.subjectKind, r.subjectId);
      await setExemption("system", s, r.item, { on: false, ended: true }, now);
      ended++;
    } catch (e) {
      // The account or gym is gone: just drop the row.
      console.error("exemption sweep", e);
      await d.delete(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, r.subjectKind), eq(paymentExemptions.subjectId, r.subjectId), eq(paymentExemptions.item, r.item)));
    }
  }
  const soon = new Date(now.getTime() + 7 * DAY);
  for (const r of await d.select().from(paymentExemptions).where(and(isNotNull(paymentExemptions.until), lte(paymentExemptions.until, soon)))) {
    if (r.warnedAt || !r.until || r.until.getTime() <= now.getTime()) continue;
    try {
      const s = await subjectOf(r.subjectKind, r.subjectId);
      if (!isExemptItem(r.item)) continue;
      await notify([s.notifyId], "exemption", {
        title: "Your free access ends soon",
        body: `You have ${thingFor(s, r.item)} free until ${lastDay(r.until)}. After that it's back to the usual price.`,
        link: linkFor(s, r.item),
      });
      await d
        .update(paymentExemptions)
        .set({ warnedAt: now })
        .where(and(eq(paymentExemptions.subjectKind, r.subjectKind), eq(paymentExemptions.subjectId, r.subjectId), eq(paymentExemptions.item, r.item)));
      warned++;
    } catch (e) {
      console.error("exemption heads-up", e);
    }
  }
  return { ended, warned };
}

/** When an account (and any gym it owns) is deleted, its exemptions and their history go too. */
export async function dropExemptions(ids: { users: string[]; gyms: string[] }): Promise<void> {
  const d = await db();
  for (const [kind, list] of [["user", ids.users], ["gym", ids.gyms]] as const) {
    if (!list.length) continue;
    await d.delete(paymentExemptions).where(and(eq(paymentExemptions.subjectKind, kind), inArray(paymentExemptions.subjectId, list)));
    await d.delete(paymentExemptionLog).where(and(eq(paymentExemptionLog.subjectKind, kind), inArray(paymentExemptionLog.subjectId, list)));
  }
}
