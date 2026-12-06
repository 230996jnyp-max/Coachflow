import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import type { ParsedCommand } from "@/lib/voice/parse";
import { isMinorRow, loadClientFor, openProfile, toUser, usersByIds } from "./accounts";
import { clearBookingMark } from "./attendance";
import { gymBusiness } from "./business";
import { logCredit } from "./credits";
import { decryptJson, encryptJson } from "./crypto";
import { db } from "./db";
import { notify, onBookingCancelled, onBookingMoved, openGroup, whenText } from "./groups";
import { membershipOf } from "./gymOrg";
import { hasConflict, loadSchedule, requestLoc, reservedCount, rulesFor, sealDetails, toBooking, travelCheck } from "./schedule";
import { bookings, gymMembers, groupMembers, groupSessions, paymentOrders, type UserRow } from "./schema";
import { recentDoneWorkouts } from "./training";
import { bookOwnSession, clientLookup, coachLocalToUtc, findClient, isAmbiguous, listCoachClients, resolveBooking, todayBookings } from "./voice";

/*
 * The voice assistant for coaches and gyms: what the fixed commands (and Claude's tools) do. Everything runs as the signed-in coach and
 * reads only what they may already see in the app: their own clients and schedule, and for a gym's owner or admin the parts of the gym
 * their role allows (the same permissions as the gym portal). A gym never sees a client's payments or health details here either; the
 * money answer is totals only.
 *
 * Booking, moving and cancelling are two steps: prepare* checks everything and returns what would happen plus a sealed token, and only
 * confirmVoice (after the coach taps Confirm) makes the change, checking it all again. A misheard name never books the wrong person.
 */

const MIN = 60_000;
const DAY = 86_400_000;

/* ---------------- Dates ---------------- */
function todayKey(offsetMin: number): string {
  return new Date(Date.now() + offsetMin * MIN).toISOString().slice(0, 10);
}
function dayBounds(offsetMin: number, dateKey?: string): { start: Date; end: Date; key: string } {
  const key = dateKey ?? todayKey(offsetMin);
  const start = coachLocalToUtc(key, "00:00", offsetMin);
  return { start, end: new Date(start.getTime() + DAY), key };
}
const fmtWhen = (d: Date | string) => new Intl.DateTimeFormat("en-SG", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Singapore" }).format(new Date(d));
const fmtTime = (d: Date | string) => new Intl.DateTimeFormat("en-SG", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Singapore" }).format(new Date(d));
const fmtDay = (key: string) => new Intl.DateTimeFormat("en-SG", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Singapore" }).format(new Date(`${key}T12:00:00+08:00`));
const firstName = (n: string) => n.trim().split(/\s+/)[0] || "Client";

/* ---------------- A coach's own day ---------------- */
export interface DayItem {
  time: string;
  start: string;
  kind: "session" | "class";
  title: string;
  location: string;
  /** Classes: places taken / places. */
  booked?: number;
  capacity?: number;
}

async function classesOf(coachIds: string[], from: Date, to: Date) {
  if (!coachIds.length) return [];
  const d = await db();
  const rows = await d
    .select()
    .from(groupSessions)
    .where(and(inArray(groupSessions.coachId, coachIds), eq(groupSessions.status, "OPEN"), gte(groupSessions.startAt, from), lt(groupSessions.startAt, to)));
  const ids = rows.map((r) => r.id);
  const members = ids.length ? await d.select({ groupId: groupMembers.groupId, status: groupMembers.status }).from(groupMembers).where(inArray(groupMembers.groupId, ids)) : [];
  return rows.map((g) => ({
    id: g.id,
    coachId: g.coachId,
    title: openGroup(g).title,
    start: g.startAt,
    end: g.endAt,
    capacity: g.capacity,
    booked: members.filter((m) => m.groupId === g.id && m.status === "CONFIRMED").length,
  }));
}

/** The coach's sessions and classes on a day (today when no date is given). */
export async function coachDay(me: UserRow, dateKey?: string): Promise<{ label: string; items: DayItem[] }> {
  const rules = await rulesFor(me.id);
  const { start, end, key } = dayBounds(rules.utcOffsetMin, dateKey);
  const sessions = await todayBookings(me, key);
  const classes = await classesOf([me.id], start, end);
  const items: DayItem[] = [
    ...sessions.bookings.map((b) => ({ time: b.timeLocal, start: b.start, kind: "session" as const, title: `${b.clientName}${b.status === "PENDING" ? " (request)" : ""}`, location: b.location })),
    ...classes.map((c) => ({ time: fmtTime(c.start), start: c.start.toISOString(), kind: "class" as const, title: c.title, location: "", booked: c.booked, capacity: c.capacity })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return { label: fmtDay(key), items };
}

/** The coach's next session or class from now. */
export async function nextUp(me: UserRow): Promise<DayItem | null> {
  const schedule = await loadSchedule(me);
  const clients = await listCoachClients(me);
  const now = Date.now();
  const nextB = schedule.bookings
    .filter((b) => (b.status === "PENDING" || b.status === "CONFIRMED") && new Date(b.start).getTime() >= now - 10 * MIN)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const nextC = (await classesOf([me.id], new Date(now - 10 * MIN), new Date(now + 14 * DAY))).sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  const b = nextB ? { time: fmtWhen(nextB.start), start: nextB.start, kind: "session" as const, title: clients.find((c) => c.row.id === nextB.clientId)?.name ?? "Client", location: nextB.customGym || nextB.place?.name || schedule.gyms.find((g) => g.id === nextB.gymId)?.name || "" } : null;
  const c = nextC ? { time: fmtWhen(nextC.start), start: nextC.start.toISOString(), kind: "class" as const, title: nextC.title, location: "", booked: nextC.booked, capacity: nextC.capacity } : null;
  if (b && c) return b.start <= c.start ? b : c;
  return b ?? c;
}

/** A client in a few words: credits, next session, last workout, recent pain, open payments. Contact details are left out. */
export async function clientSummary(me: UserRow, cmd: ParsedCommand) {
  const r = await clientLookup(me, cmd);
  if ("error" in r) return { error: r.error as string };
  const workouts = await recentDoneWorkouts(r.client.id, 20);
  const now = Date.now();
  const days = (iso: string) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
  const last = workouts[0];
  const pain = workouts.find((w) => (w.feedback?.pain ?? 0) >= 4 && now - new Date(w.startedAt).getTime() < 14 * DAY);
  const [row] = await usersByIds([r.client.id]);
  return {
    name: r.client.name,
    /** Under 18: health details never go to an AI model (the spoken answer without AI still has them). */
    minor: row ? isMinorRow(row) : false,
    goal: r.client.goal,
    credits: r.client.credits,
    bookableCredits: r.client.bookableCredits,
    nextSession: r.nextBooking ? { when: fmtWhen(r.nextBooking.start), location: r.nextBooking.location } : null,
    lastWorkout: last ? { title: last.title, daysAgo: days(last.startedAt) } : null,
    workoutsLast7Days: workouts.filter((w) => now - new Date(w.startedAt).getTime() < 7 * DAY).length,
    recentPain: pain ? { level: pain.feedback?.pain ?? 0, areas: pain.feedback?.areas ?? [], daysAgo: days(pain.startedAt) } : null,
    lastPaid: r.lastPaid ? { package: r.lastPaid.name, amountCents: r.lastPaid.amountCents, paidAt: r.lastPaid.paidAt } : null,
    unpaidOrders: r.unpaidOrders,
  };
}

/** Clients with one session credit or fewer left to book with (after the sessions already booked). */
export async function lowCredits(me: UserRow): Promise<{ name: string; bookable: number }[]> {
  const clients = await listCoachClients(me);
  const out: { name: string; bookable: number }[] = [];
  for (const c of clients) {
    if (c.profile.archived) continue;
    const bookable = c.profile.credits - (await reservedCount(c.row.id));
    if (bookable <= 1) out.push({ name: c.name, bookable });
  }
  return out.sort((a, b) => a.bookable - b.bookable);
}

/* ---------------- Book, move, cancel: read back, then confirm ---------------- */
type Plan =
  | { a: "book"; clientId: string; start: string; gymId: string | null; customGym: string }
  | { a: "cancel"; bookingId: string }
  | { a: "move"; bookingId: string; start: string }
  /** A coach's client booking a session with their own coach. */
  | { a: "book-own"; date: string; time: string; location?: string };
export interface Prepared {
  action: Plan["a"];
  summary: string;
  token: string;
}
const aadConfirm = (userId: string) => `voice-confirm:${userId}`;
const sealPlan = (me: UserRow, plan: Plan): string => encryptJson({ plan, exp: Date.now() + 5 * MIN }, aadConfirm(me.id));
function openPlan(me: UserRow, token: unknown): Plan | null {
  if (typeof token !== "string" || token.length > 4000) return null;
  try {
    const v = decryptJson<{ plan: Plan; exp: number }>(token, aadConfirm(me.id));
    return v.exp > Date.now() ? v.plan : null;
  } catch {
    return null;
  }
}

/** The place as it was said: the parser lower-cases it, so take the same words from the transcript ("Harbour Gym"). */
function placeAsSaid(cmd: ParsedCommand): string {
  const l = cmd.location ?? "";
  const i = l ? cmd.text.toLowerCase().lastIndexOf(l.toLowerCase()) : -1;
  return i >= 0 ? cmd.text.slice(i, i + l.length) : l;
}

async function locationFor(me: UserRow, cmd: ParsedCommand, defaultGymId: string | null) {
  const schedule = await loadSchedule(me);
  const said = cmd.location?.toLowerCase();
  const gymId = schedule.gyms.find((g) => said && g.name.toLowerCase().includes(said))?.id ?? defaultGymId ?? schedule.gyms[0]?.id ?? null;
  const customGym = !gymId ? placeAsSaid(cmd) : "";
  const label = gymId ? (schedule.gyms.find((g) => g.id === gymId)?.name ?? "your gym") : customGym;
  return { gymId, customGym, label };
}

export async function prepareBook(me: UserRow, cmd: ParsedCommand): Promise<Prepared | { error: string }> {
  if (!cmd.clientName) return { error: "Who should I book?" };
  if (!cmd.date) return { error: "Which day? Say a day and a time, like Tuesday 6pm." };
  if (!cmd.time) return { error: "What time? Say a time, like 6pm." };
  const found = await findClient(me, cmd.clientName);
  if (!found) return { error: `I couldn't find a client called ${cmd.clientName}.` };
  if (isAmbiguous(found)) return { error: `I found more than one: ${found.ambiguous.join(", ")}. Which one did you mean?` };
  const rules = await rulesFor(me.id);
  const start = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin);
  const end = new Date(start.getTime() + rules.sessionMinutes * MIN);
  if (start.getTime() < Date.now()) return { error: "That time is in the past." };
  const loc = await locationFor(me, cmd, found.profile.defaultGymId);
  if (!loc.gymId && !loc.customGym) return { error: "Where should this session be? Say a location, like at Anytime Fitness." };
  if (await hasConflict(me.id, start, end)) return { error: "That time overlaps another session." };
  const travel = await travelCheck(me.id, start, end, requestLoc({ gymId: loc.gymId, customGym: loc.customGym }), rules, undefined, true);
  if (travel) return { error: travel };
  return { action: "book", summary: `Book ${found.name}, ${fmtWhen(start)} at ${loc.label}?`, token: sealPlan(me, { a: "book", clientId: found.row.id, start: start.toISOString(), gymId: loc.gymId, customGym: loc.customGym }) };
}

export async function prepareCancel(me: UserRow, cmd: ParsedCommand): Promise<Prepared | { error: string }> {
  const r = await resolveBooking(me, cmd);
  if ("error" in r) return { error: r.error ?? "I couldn't find that session." };
  const clients = await listCoachClients(me);
  const name = clients.find((c) => c.row.id === r.booking.clientId)?.name ?? "the client";
  return { action: "cancel", summary: `Cancel ${firstName(name)}'s session on ${fmtWhen(r.booking.start)}?`, token: sealPlan(me, { a: "cancel", bookingId: r.booking.id }) };
}

export async function prepareMove(me: UserRow, cmd: ParsedCommand): Promise<Prepared | { error: string }> {
  if (!cmd.date) return { error: "Which day should I move it to? Say a day and a time, like Thursday 7pm." };
  if (!cmd.time) return { error: "What time should I move it to?" };
  const r = await resolveBooking(me, { ...cmd, date: cmd.fromDate, time: cmd.fromTime });
  if ("error" in r) return { error: r.error ?? "I couldn't find that session." };
  const rules = await rulesFor(me.id);
  const start = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin);
  const end = new Date(start.getTime() + rules.sessionMinutes * MIN);
  if (start.getTime() < Date.now()) return { error: "That time is in the past." };
  if (await hasConflict(me.id, start, end, r.booking.id)) return { error: "That time overlaps another session." };
  const travel = await travelCheck(me.id, start, end, requestLoc({ gymId: r.booking.gymId, customGym: r.booking.customGym || undefined, place: r.booking.place }), rules, r.booking.id, true);
  if (travel) return { error: travel };
  const clients = await listCoachClients(me);
  const name = clients.find((c) => c.row.id === r.booking.clientId)?.name ?? "the client";
  return { action: "move", summary: `Move ${firstName(name)}'s session from ${fmtWhen(r.booking.start)} to ${fmtWhen(start)}?`, token: sealPlan(me, { a: "move", bookingId: r.booking.id, start: start.toISOString() }) };
}

/** A coach's client: "Book a session with my coach for Tuesday 6pm", read back first (every booking rule is checked now and again on Confirm). */
export async function prepareOwnBook(me: UserRow, cmd: ParsedCommand): Promise<Prepared | { error: string }> {
  const r = await bookOwnSession(me, cmd, { dryRun: true });
  if ("error" in r) return { error: r.error ?? "That didn't work." };
  if (!("preview" in r) || !r.preview || !cmd.date || !cmd.time) return { error: "That didn't work. Please try again." };
  const p = r.preview;
  return { action: "book-own", summary: `Book a session with ${firstName(p.coachName)}, ${p.when}${p.location ? ` at ${p.location}` : ""}?`, token: sealPlan(me, { a: "book-own", date: cmd.date, time: cmd.time, location: cmd.location }) };
}

/** The person tapped Confirm: everything is checked again, then the change is made exactly as read back. */
export async function confirmVoice(me: UserRow, token: unknown): Promise<{ reply: string; intent: string } | { error: string }> {
  const plan = openPlan(me, token);
  if (!plan) return { error: "That confirmation has expired. Say the command again." };
  if (plan.a === "book-own") {
    const r = await bookOwnSession(me, { intent: "book-own", date: plan.date, time: plan.time, location: plan.location, text: "" });
    if ("error" in r) return { error: r.error ?? "That didn't work." };
    if (!("booking" in r) || !r.booking) return { error: "That didn't work. Please try again." };
    return { intent: "book-own", reply: r.autoConfirm ? `Booked: ${r.booking.dateLocal} at ${r.booking.timeLocal} with ${firstName(r.booking.clientName)}.` : `Requested ${r.booking.dateLocal} at ${r.booking.timeLocal}. Your coach will confirm it.` };
  }
  const d = await db();
  const rules = await rulesFor(me.id);
  if (plan.a === "book") {
    const client = await loadClientFor(me, plan.clientId);
    if (!client || client.coachId !== me.id) return { error: "That client is no longer yours." };
    const start = new Date(plan.start);
    const end = new Date(start.getTime() + rules.sessionMinutes * MIN);
    if (start.getTime() < Date.now()) return { error: "That time is now in the past." };
    if (await hasConflict(me.id, start, end)) return { error: "That time overlaps another session now." };
    const travel = await travelCheck(me.id, start, end, requestLoc({ gymId: plan.gymId, customGym: plan.customGym }), rules, undefined, true);
    if (travel) return { error: travel };
    const id = `b_${randomUUID()}`;
    await d.insert(bookings).values({ id, coachId: me.id, clientId: client.id, startAt: start, endAt: end, status: "CONFIRMED", focus: "Full Body", createdBy: "TRAINER", detailsEnc: sealDetails(id, { notes: "", customGym: plan.customGym || undefined, gymId: plan.gymId }) });
    await logCredit({ clientId: client.id, coachId: me.id, pool: "SESSION", kind: "RESERVED", delta: 0, sessionType: "1-on-1 PT", label: `1-on-1 session · ${await whenText(me.id, start)}` });
    return { intent: "book", reply: `Booked ${toUser(client).name} for ${fmtWhen(start)}.` };
  }
  const [row] = await d.select().from(bookings).where(eq(bookings.id, plan.bookingId)).limit(1);
  if (!row || row.coachId !== me.id) return { error: "That session wasn't found." };
  if (row.status !== "PENDING" && row.status !== "CONFIRMED") return { error: "That session can no longer be changed." };
  const [client] = await usersByIds([row.clientId]);
  const name = client ? firstName(toUser(client).name) : "the client";
  if (plan.a === "cancel") {
    await d.update(bookings).set({ status: "CANCELLED", rev: row.rev + 1 }).where(eq(bookings.id, row.id));
    await clearBookingMark(row);
    await onBookingCancelled(row.id, row.clientId);
    await notify([row.clientId], "booking_changed", { title: "Your session was cancelled", body: `Your coach cancelled your session on ${await whenText(me.id, row.startAt)}.`, link: "/book" }, { email: false });
    return { intent: "cancel", reply: `Cancelled ${name}'s session on ${fmtWhen(row.startAt)}. They've been told.` };
  }
  const start = new Date(plan.start);
  const end = new Date(start.getTime() + rules.sessionMinutes * MIN);
  if (start.getTime() < Date.now()) return { error: "That time is now in the past." };
  if (await hasConflict(me.id, start, end, row.id)) return { error: "That time overlaps another session now." };
  const original = toBooking(row);
  await d
    .update(bookings)
    .set({ startAt: start, endAt: end, rev: row.rev + 1, detailsEnc: sealDetails(row.id, { notes: original.notes, customGym: original.customGym || undefined, gymId: original.gymId, place: original.place }) })
    .where(eq(bookings.id, row.id));
  await onBookingMoved(row.id, start, end, { gymId: original.gymId, customGym: original.customGym || undefined, place: original.place });
  await notify([row.clientId], "booking_changed", { title: "Your session was updated", body: `Your coach changed your session: it is now ${await whenText(me.id, start)}.`, link: "/book" }, { email: false });
  return { intent: "move", reply: `Moved ${name}'s session to ${fmtWhen(start)}. They've been told.` };
}

/* ---------------- Gym owner and admins ---------------- */
type GymNeed = "schedule.view" | "hours.view" | "owner";
async function gymFor(me: UserRow, need: GymNeed) {
  const m = await membershipOf(me.id);
  if (!m || m.member.status !== "ACTIVE" || m.gym.status !== "ACTIVE") return { error: "That's for a gym's owner and admins. You aren't in a gym on CoachFlow." };
  const ok = need === "owner" ? m.isOwner : m.perms.includes(need);
  if (!ok) return { error: need === "owner" ? "Only the gym's owner can ask about the gym's money." : "Your gym role doesn't allow that. Ask the gym's owner." };
  const d = await db();
  const members = await d.select({ userId: gymMembers.userId }).from(gymMembers).where(and(eq(gymMembers.gymId, m.gym.id), eq(gymMembers.status, "ACTIVE")));
  const ids = members.map((x) => x.userId);
  const people = await usersByIds(ids);
  return { m, ids, nameOf: new Map(people.map((p) => [p.id, (p.name ?? p.username).trim()])) };
}

/** The whole gym's day: every coach's sessions (client first names only) and classes, and who is free right now (today only). */
export async function gymDay(me: UserRow, dateKey?: string) {
  const g = await gymFor(me, "schedule.view");
  if ("error" in g) return { error: g.error };
  const { start, end, key } = dayBounds(480, dateKey);
  const d = await db();
  const rows = g.ids.length
    ? await d.select().from(bookings).where(and(inArray(bookings.coachId, g.ids), inArray(bookings.status, ["PENDING", "CONFIRMED"]), gte(bookings.startAt, start), lt(bookings.startAt, end)))
    : [];
  const clients = await usersByIds([...new Set(rows.map((r) => r.clientId))]);
  const clientFirst = new Map(clients.map((c) => { try { return [c.id, firstName(openProfile(c).name)]; } catch { return [c.id, "Client"]; } }));
  const classes = await classesOf(g.ids, start, end);
  const items = [
    ...rows.map((r) => ({ start: r.startAt.toISOString(), time: fmtTime(r.startAt), coach: g.nameOf.get(r.coachId) ?? "Coach", what: `1-on-1 with ${clientFirst.get(r.clientId) ?? "a client"}`, end: r.endAt.toISOString() })),
    ...classes.map((c) => ({ start: c.start.toISOString(), time: fmtTime(c.start), coach: g.nameOf.get(c.coachId) ?? "Coach", what: `${c.title} (${c.booked}/${c.capacity})`, end: c.end.toISOString() })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  const isToday = key === todayKey(480);
  const now = new Date().toISOString();
  const busy = new Set(items.filter((i) => i.start <= now && i.end > now).map((i) => i.coach));
  const freeNow = isToday ? g.ids.map((id) => g.nameOf.get(id) ?? "Coach").filter((n) => !busy.has(n)) : null;
  return { gym: g.m.gym.name, label: fmtDay(key), items: items.map(({ end: _e, ...rest }) => { void _e; return rest; }), freeNow };
}

/** How full classes are: tonight / tomorrow / this week, optionally one class by name, or only the under-half-full ones. */
export async function classFill(me: UserRow, text: string, dateKey?: string) {
  const m = await membershipOf(me.id);
  const inGym = m && m.member.status === "ACTIVE" && m.gym.status === "ACTIVE" && m.perms.includes("schedule.view");
  const g = inGym ? await gymFor(me, "schedule.view") : null;
  const ids = g && !("error" in g) ? g.ids : [me.id];
  const lower = text.toLowerCase();
  const now = new Date();
  let from = now;
  let to: Date;
  if (/\b(this|next) week\b|\bweek\b/.test(lower)) to = new Date(now.getTime() + 7 * DAY);
  else if (dateKey) {
    const b = dayBounds(480, dateKey);
    from = b.start;
    to = b.end;
  } else to = dayBounds(480).end;
  const all = await classesOf(ids, from, to);
  const STOP = new Set(["how", "full", "is", "the", "tonight", "tonights", "today", "todays", "tomorrow", "class", "classes", "this", "week", "which", "are", "under", "half", "booked", "many", "people", "for", "in", "what", "s"]);
  const words = lower.replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w));
  let list = all;
  const named = words.length ? all.filter((c) => words.some((w) => c.title.toLowerCase().includes(w))) : [];
  if (named.length) list = named;
  if (/\bhalf\b|\bunder\b|\bempty\b|\bquiet\b/.test(lower)) list = list.filter((c) => c.capacity > 0 && c.booked / c.capacity < 0.5);
  const nameOf = g && !("error" in g) ? g.nameOf : new Map([[me.id, me.name ?? "you"]]);
  return {
    classes: list
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .slice(0, 12)
      .map((c) => ({ title: c.title, when: fmtWhen(c.start), coach: nameOf.get(c.coachId) ?? "Coach", booked: c.booked, capacity: c.capacity, pct: c.capacity ? Math.round((c.booked / c.capacity) * 100) : null })),
    searchedFor: named.length ? words.join(" ") : null,
  };
}

/** Each coach's last 30 days (sessions, classes, attendance, no-shows), from the gym's analytics page. */
export async function coachPerformance(me: UserRow) {
  const g = await gymFor(me, "hours.view");
  if ("error" in g) return { error: g.error };
  const b = await gymBusiness(me);
  return {
    gym: b.gymName,
    coaches: (b.performance ?? []).slice(0, 10).map((p) => ({ name: p.name, sessions30: p.sessions30, sessionsPrev30: p.sessionsPrev30, classes30: p.classes30, attendancePct: p.attendancePct, noShows90: p.noShows90, clients: p.clients })),
  };
}

/** The gym's coaches' takings this month and payments still open. Totals per coach only: no client names or payments. */
export async function gymMoney(me: UserRow) {
  const g = await gymFor(me, "owner");
  if ("error" in g) return { error: g.error };
  const nowSg = new Date(Date.now() + 8 * 3_600_000);
  const monthStart = new Date(Date.UTC(nowSg.getUTCFullYear(), nowSg.getUTCMonth(), 1) - 8 * 3_600_000);
  const d = await db();
  const paid = g.ids.length ? await d.select({ coachId: paymentOrders.coachId, amountCents: paymentOrders.amountCents }).from(paymentOrders).where(and(inArray(paymentOrders.coachId, g.ids), eq(paymentOrders.status, "PAID"), gte(paymentOrders.paidAt, monthStart))) : [];
  const open = g.ids.length ? await d.select({ coachId: paymentOrders.coachId, amountCents: paymentOrders.amountCents }).from(paymentOrders).where(and(inArray(paymentOrders.coachId, g.ids), inArray(paymentOrders.status, ["PENDING", "AWAITING"]))) : [];
  const per = new Map<string, number>();
  for (const p of paid) per.set(p.coachId, (per.get(p.coachId) ?? 0) + p.amountCents);
  return {
    gym: g.m.gym.name,
    month: new Intl.DateTimeFormat("en-SG", { month: "long", timeZone: "Asia/Singapore" }).format(new Date()),
    totalCents: paid.reduce((a, p) => a + p.amountCents, 0),
    payments: paid.length,
    openCount: open.length,
    openCents: open.reduce((a, p) => a + p.amountCents, 0),
    byCoach: [...per.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, cents]) => ({ name: g.nameOf.get(id) ?? "Coach", cents })),
  };
}

