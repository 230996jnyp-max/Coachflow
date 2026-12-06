import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { loadClientFor, openProfile, toProfile, toUser } from "./accounts";
import { clearBookingMark } from "./attendance";
import { db } from "./db";
import { logCredit } from "./credits";
import { onBookingCancelled, onBookingMoved, whenText } from "./groups";
import { notFound } from "./http";
import { listForCoach } from "./payments";
import { bookings, paymentOrders, users, type UserRow } from "./schema";
import {
  clientCredits,
  hasConflict,
  loadSchedule,
  requestLoc,
  reservedCount,
  rulesFor,
  sealDetails,
  slotAllowed,
  toBooking,
  travelCheck,
} from "./schedule";
import { loadAssignments } from "./assignments";
import { loadBody, putMetric } from "./bodyData";
import { SEED_EXERCISES } from "@/data/exercises";
import { aiPlanView } from "./aiPlan";
import { trainerView } from "./aiTrainer";
import { loadTraining, putWorkout } from "./training";
import { isAssignmentDone } from "@/lib/assignments";
import { doneWorkouts, weeklyBuckets, weekStreak, workoutSetCount } from "@/lib/stats";
import type { Workout } from "@/lib/types";
import type { ParsedCommand } from "@/lib/voice/parse";

/**
 * Voice Assistant MVP — server tools, trainer-side only.
 *
 * Every function here runs as the signed-in coach (requireUser(["OWNER","COACH"])
 * in the route) and reuses the app's real data paths:
 *  - bookings: loadSchedule() — same source as /schedule and /trainer
 *  - clients: users where role=CLIENT and coachId=me.id, via loadClientFor()
 *  - payments: listForCoach() — paymentOrders, same source as /api/payments
 *  - writes: the same insert/update + credit-log + notify calls as
 *    POST /api/bookings and PATCH /api/bookings/[id]
 *
 * No fake data. If a command cannot be resolved to a real client / booking /
 * location, it returns a clarification instead of inventing one.
 */

export interface VoiceClient {
  id: string;
  name: string;
  credits: number;
  bookableCredits: number;
  goal: string;
  email: string;
  phone: string;
}

export interface VoiceBookingOut {
  id: string;
  clientId: string;
  clientName: string;
  start: string;
  end: string;
  /** Date / time in the coach's local day (b.start is a UTC ISO string — slicing it shows UTC, not local time). */
  dateLocal: string;
  timeLocal: string;
  status: string;
  location: string;
  focus: string;
}

export function toLocalParts(iso: string, offsetMin: number): { dateLocal: string; timeLocal: string } {
  const local = new Date(new Date(iso).getTime() + offsetMin * 60000);
  return {
    dateLocal: local.toISOString().slice(0, 10),
    timeLocal: local.toISOString().slice(11, 16),
  };
}

export function toVoiceBooking(
  b: ReturnType<typeof toBooking>,
  name: string,
  offsetMin = 480,
  gyms: { id: string; name: string }[] = [],
): VoiceBookingOut {
  const { dateLocal, timeLocal } = toLocalParts(b.start, offsetMin);
  return {
    id: b.id,
    clientId: b.clientId,
    clientName: name,
    start: b.start,
    end: b.end,
    dateLocal,
    timeLocal,
    status: b.status,
    // A booking usually stores a gymId, not a place name — resolve it, or the reply would say "—".
    location: b.customGym || b.place?.name || gyms.find((g) => g.id === b.gymId)?.name || "—",
    focus: b.focus,
  };
}

export async function listCoachClients(me: UserRow): Promise<{ row: UserRow; name: string; profile: ReturnType<typeof toProfile> }[]> {
  const d = await db();
  const rows = await d.select().from(users).where(and(eq(users.role, "CLIENT"), eq(users.coachId, me.id)));
  const out: { row: UserRow; name: string; profile: ReturnType<typeof toProfile> }[] = [];
  for (const r of rows) {
    try {
      out.push({ row: r, name: toUser(r).name, profile: toProfile(r) });
    } catch {
      // A row whose profile cannot be decrypted is skipped, never invented.
    }
  }
  return out;
}

/** Match a spoken name to one of the coach's clients. First name wins, then full name, then substring. */
export async function findClient(me: UserRow, spoken?: string): Promise<{ row: UserRow; name: string; profile: ReturnType<typeof toProfile> } | { ambiguous: string[] } | null> {
  if (!spoken) return null;
  const clients = await listCoachClients(me);
  const q = spoken.trim().toLowerCase();
  const first = q.split(/\s+/)[0];
  const byFirst = clients.filter((c) => c.name.toLowerCase().split(/\s+/)[0] === first);
  if (byFirst.length === 1) return byFirst[0];
  if (byFirst.length > 1) return { ambiguous: byFirst.map((c) => c.name) };
  const byFull = clients.filter((c) => c.name.toLowerCase() === q);
  if (byFull.length === 1) return byFull[0];
  const bySub = clients.filter((c) => c.name.toLowerCase().includes(q));
  if (bySub.length === 1) return bySub[0];
  if (bySub.length > 1) return { ambiguous: bySub.map((c) => c.name) };
  return null;
}

export function isAmbiguous(
  r: unknown,
): r is { ambiguous: string[] } {
  return !!r && typeof r === "object" && "ambiguous" in (r as Record<string, unknown>);
}

/** Coach-local "today" (Asia/Singapore, UTC+8 by default — rules.utcOffsetMin). */
function coachDayBounds(offsetMin: number, dateKey?: string): { start: Date; end: Date; label: string } {
  if (dateKey) {
    // A specific coach-local day (YYYY-MM-DD) instead of today.
    const start = coachLocalToUtc(dateKey, "00:00", offsetMin);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    const label = new Intl.DateTimeFormat("en-SG", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Singapore" }).format(new Date(start.getTime() + 12 * 3600 * 1000));
    return { start, end, label };
  }
  const now = new Date();
  const local = new Date(now.getTime() + offsetMin * 60000);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  const start = new Date(Date.UTC(y, m, d) - offsetMin * 60000);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  const label = new Intl.DateTimeFormat("en-SG", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Singapore" }).format(now);
  return { start, end, label };
}

/** Local date+time (YYYY-MM-DD + HH:MM, coach time) → UTC Date. */
export function coachLocalToUtc(date: string, time: string, offsetMin: number): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - offsetMin * 60000);
}

/** 1 — Today's bookings, from loadSchedule() (the same source as /schedule). */
export async function todayBookings(me: UserRow, dateKey?: string) {
  const rules = await rulesFor(me.id);
  const { start, end, label } = coachDayBounds(rules.utcOffsetMin, dateKey);
  const schedule = await loadSchedule(me);
  const clients = await listCoachClients(me);
  const nameOf = (id: string) => clients.find((c) => c.row.id === id)?.name ?? "Client";
  const list = schedule.bookings
    .filter((b) => (b.status === "PENDING" || b.status === "CONFIRMED") && new Date(b.start) >= start && new Date(b.start) < end)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((b) => toVoiceBooking(b, nameOf(b.clientId), rules.utcOffsetMin, schedule.gyms));
  return { label, bookings: list };
}

/** 4 — Client lookup: credits, next booking, last paid order. */
export async function clientLookup(me: UserRow, cmd: ParsedCommand) {
  const found = await findClient(me, cmd.clientName);
  if (!found) return { error: cmd.clientName ? `I couldn't find a client called ${cmd.clientName}.` : "Which client should I look up?" };
  if (isAmbiguous(found)) return { error: `I found more than one: ${found.ambiguous.join(", ")}. Which one did you mean?` };
  const schedule = await loadSchedule(me);
  const now = new Date();
  const next = schedule.bookings
    .filter((b) => b.clientId === found.row.id && (b.status === "PENDING" || b.status === "CONFIRMED") && new Date(b.start) >= now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const { orders } = await listForCoach(me, { clientId: found.row.id, limit: 20 });
  const lastPaid = orders.find((o) => o.status === "PAID");
  const credits = clientCredits(found.row);
  const bookable = credits - (await reservedCount(found.row.id));
  const client: VoiceClient = {
    id: found.row.id,
    name: found.name,
    credits,
    bookableCredits: bookable,
    goal: found.profile.goal,
    email: found.profile.email,
    phone: found.profile.phone,
  };
  return {
    client,
    nextBooking: next ? toVoiceBooking(next, found.name, (await rulesFor(me.id)).utcOffsetMin, schedule.gyms) : null,
    lastPaid: lastPaid ? { name: lastPaid.name, amountCents: lastPaid.amountCents, paidAt: lastPaid.paidAt } : null,
    unpaidOrders: orders.filter((o) => o.status === "PENDING" || o.status === "AWAITING").map((o) => ({ name: o.name, amountCents: o.amountCents, status: o.status })),
  };
}

/**
 * 3 — "Who hasn't paid this week?"
 *
 * CoachFlow has no per-session invoice: coaches sell packages (paymentOrders)
 * and clients spend session credits. So "hasn't paid" here means, for a client
 * with a session in the last 7 days or the next 7 days:
 *  - they have no session credits left to book with (credits − reserved ≤ 0), AND
 *  - no PAID package order in the last 7 days, OR
 *  - they have a PENDING / AWAITING (unconfirmed) order.
 * The reason is shown per client so the trainer can see why they are listed.
 * This definition is stated in the README — it is not a native "unpaid" field.
 */
export async function unpaidThisWeek(me: UserRow) {
  const schedule = await loadSchedule(me);
  const clients = await listCoachClients(me);
  const { orders } = await listForCoach(me, { limit: 200 });
  const now = Date.now();
  const weekAgo = now - 7 * 86400000;
  const weekAhead = now + 7 * 86400000;
  const activeIds = new Set(
    schedule.bookings
      .filter((b) => (b.status === "PENDING" || b.status === "CONFIRMED" || b.status === "COMPLETED") && new Date(b.start).getTime() >= weekAgo && new Date(b.start).getTime() <= weekAhead)
      .map((b) => b.clientId),
  );
  const out: { name: string; reason: string; credits: number; lastPaidAt: string | null }[] = [];
  for (const c of clients) {
    if (!activeIds.has(c.row.id)) continue;
    const mine = orders.filter((o) => o.clientId === c.row.id);
    const lastPaid = mine.filter((o) => o.status === "PAID").sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))[0];
    const lastPaidAt = lastPaid?.paidAt ?? null;
    const paidThisWeek = !!lastPaidAt && new Date(lastPaidAt).getTime() >= weekAgo;
    const openOrder = mine.find((o) => o.status === "PENDING" || o.status === "AWAITING");
    const bookable = c.profile.credits - (await reservedCount(c.row.id));
    if (openOrder) {
      out.push({ name: c.name, reason: `Has an unconfirmed order: ${openOrder.name} (${openOrder.status}).`, credits: c.profile.credits, lastPaidAt });
    } else if (bookable <= 0 && !paidThisWeek) {
      out.push({
        name: c.name,
        reason: lastPaidAt ? `No session credits left, and no payment since ${lastPaidAt.slice(0, 10)}.` : "No session credits left, and no paid order on record.",
        credits: c.profile.credits,
        lastPaidAt,
      });
    }
  }
  return { clients: out };
}

/** 2 — Book a client. Coach-side: no slot / credit check (same as POST /api/bookings for a coach), but conflict + location are enforced. */
export async function bookClient(me: UserRow, cmd: ParsedCommand) {
  if (!cmd.clientName) return { error: "Who should I book?" };
  if (!cmd.date) return { error: "Which day? Say a day and a time, like Tuesday 6pm." };
  if (!cmd.time) return { error: "What time? Say a time, like 6pm." };
  const found = await findClient(me, cmd.clientName);
  if (!found) return { error: `I couldn't find a client called ${cmd.clientName}.` };
  if (isAmbiguous(found)) return { error: `I found more than one: ${found.ambiguous.join(", ")}. Which one did you mean?` };

  const rules = await rulesFor(me.id);
  const start = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin);
  const end = new Date(start.getTime() + rules.sessionMinutes * 60000);
  if (start.getTime() < Date.now()) return { error: "That time is in the past." };

  // Location: the booking API requires one. Use, in order: what was said,
  // the client's default gym, then the coach's first gym. Never invent a gym.
  const schedule = await loadSchedule(me);
  const gymId = schedule.gyms.find((g) => cmd.location && g.name.toLowerCase().includes(cmd.location.toLowerCase()))?.id
    ?? found.profile.defaultGymId
    ?? schedule.gyms[0]?.id
    ?? null;
  const customGym = !gymId ? (cmd.location ?? "") : "";
  if (!gymId && !customGym) return { error: "Where should this session be? I don't have a gym on file for this client — say a location." };

  if (await hasConflict(me.id, start, end)) return { error: "That time overlaps another session." };
  const d = await db();
  const id = `b_${randomUUID()}`;
  const [row] = await d
    .insert(bookings)
    .values({
      id,
      coachId: me.id,
      clientId: found.row.id,
      startAt: start,
      endAt: end,
      status: rules.autoConfirm ? "CONFIRMED" : "PENDING",
      focus: "Full Body",
      createdBy: "TRAINER",
      detailsEnc: sealDetails(id, { notes: "", customGym: customGym || undefined, gymId }),
    })
    .returning();
  await logCredit({ clientId: found.row.id, coachId: me.id, pool: "SESSION", kind: "RESERVED", delta: 0, sessionType: "1-on-1 PT", label: `1-on-1 session · ${await whenText(me.id, start)}` });
  return { booking: toVoiceBooking(toBooking(row), found.name, rules.utcOffsetMin, schedule.gyms) };
}

/** Resolve a booking to cancel / move: by client + day/time, or the client's next upcoming session. */
export async function resolveBooking(me: UserRow, cmd: ParsedCommand) {
  const schedule = await loadSchedule(me);
  let list = schedule.bookings.filter((b) => (b.status === "PENDING" || b.status === "CONFIRMED"));
  if (cmd.clientName) {
    const found = await findClient(me, cmd.clientName);
    if (!found) return { error: `I couldn't find a client called ${cmd.clientName}.` };
    if (isAmbiguous(found)) return { error: `I found more than one: ${found.ambiguous.join(", ")}. Which one did you mean?` };
    list = list.filter((b) => b.clientId === found.row.id);
  }
  if (cmd.date && cmd.time) {
    const rules = await rulesFor(me.id);
    const at = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin).getTime();
    const hit = list.find((b) => Math.abs(new Date(b.start).getTime() - at) < 30 * 60000);
    if (hit) return { booking: hit };
    // A specific day+time was given and nothing matches: do NOT fall through
    // to a different session — that would cancel/move the wrong booking.
    return { error: "I couldn't find a session at that day and time." };
  } else if (cmd.date) {
    // The coach's local day, not the UTC date (a 7 am session in Singapore is the previous day in UTC).
    const offset = (await rulesFor(me.id)).utcOffsetMin;
    const hit = list.filter((b) => toLocalParts(b.start, offset).dateLocal === cmd.date).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (hit) return { booking: hit };
    return { error: "I couldn't find a session on that day." };
  }
  const next = list.filter((b) => new Date(b.start).getTime() >= Date.now()).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!next) return { error: "I couldn't find an upcoming session to change." };
  return { booking: next };
}

/** 5a — Cancel a booking (same effect as PATCH /api/bookings/[id] { action: "cancel" }). */
export async function cancelBooking(me: UserRow, cmd: ParsedCommand) {
  const resolved = await resolveBooking(me, cmd);
  if ("error" in resolved) return { error: resolved.error };
  const { booking } = resolved;
  const d = await db();
  const [row] = await d.select().from(bookings).where(eq(bookings.id, booking.id)).limit(1);
  if (!row) throw notFound("Booking not found.");
  const [u] = await d.update(bookings).set({ status: "CANCELLED", rev: row.rev + 1 }).where(eq(bookings.id, booking.id)).returning();
  await clearBookingMark(row);
  await onBookingCancelled(booking.id, row.clientId);
  const clients = await listCoachClients(me);
  const schedule = await loadSchedule(me);
  return { booking: toVoiceBooking(toBooking(u), clients.find((c) => c.row.id === row.clientId)?.name ?? "Client", (await rulesFor(me.id)).utcOffsetMin, schedule.gyms) };
}

/** 5b — Move a booking (same effect as PATCH /api/bookings/[id] { action: "reschedule" }), keeping its original location. */
export async function moveBooking(me: UserRow, cmd: ParsedCommand) {
  if (!cmd.date) return { error: "Which day should I move it to? Say a day and a time, like Thursday 7pm." };
  if (!cmd.time) return { error: "What time should I move it to?" };
  // The destination is cmd.date/time. The session being moved is the one at
  // cmd.fromDate/fromTime when given (model path), else the client's next one.
  const resolved = await resolveBooking(me, { ...cmd, date: cmd.fromDate, time: cmd.fromTime });
  if ("error" in resolved) return { error: resolved.error };
  const { booking } = resolved;
  const rules = await rulesFor(me.id);
  const start = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin);
  const end = new Date(start.getTime() + rules.sessionMinutes * 60000);
  if (start.getTime() < Date.now()) return { error: "That time is in the past." };
  if (await hasConflict(me.id, start, end, booking.id)) return { error: "That time overlaps another session." };
  const d = await db();
  const [row] = await d.select().from(bookings).where(eq(bookings.id, booking.id)).limit(1);
  if (!row) throw notFound("Booking not found.");
  // Keep the original location exactly: reschedule requires one, and the voice command did not change it.
  const original = toBooking(row);
  const [u] = await d
    .update(bookings)
    .set({
      startAt: start,
      endAt: end,
      rev: row.rev + 1,
      detailsEnc: sealDetails(booking.id, { notes: original.notes, customGym: original.customGym || undefined, gymId: original.gymId }),
    })
    .where(eq(bookings.id, booking.id))
    .returning();
  await onBookingMoved(booking.id, start, end, { gymId: original.gymId, customGym: original.customGym || undefined, place: original.place });
  const clients = await listCoachClients(me);
  const schedule = await loadSchedule(me);
  return { booking: toVoiceBooking(toBooking(u), clients.find((c) => c.row.id === row.clientId)?.name ?? "Client", rules.utcOffsetMin, schedule.gyms) };
}

/* ============================================================================
 * Trainee side (role CLIENT, "I TRAIN" / solo trainee with a coach).
 *
 * Scoped ONLY to the signed-in trainee's own data:
 *  - loadSchedule(me) already hides other clients' bookings (a CLIENT only
 *    sees their own in full; everyone else's show as "occupied").
 *  - loadAssignments(me) returns only their own assignments.
 *  - loadTraining(me) / loadBody(me) return only workouts / check-ins the
 *    trainee may write (their own, plus — for a CLIENT — their coach's).
 *  - No function here takes a client name or id from the transcript, so a
 *    trainee cannot look up, book for, or cancel anyone else.
 * A trainee with no coach (personal / solo, coachId null) has no sessions
 * or credits: those commands say so instead of inventing a coach.
 * ========================================================================== */

/** The trainee's coach row, for names in replies. Null for a solo trainee. */
async function coachOf(me: UserRow): Promise<{ id: string; name: string } | null> {
  if (!me.coachId) return null;
  const d = await db();
  const [row] = await d.select().from(users).where(eq(users.id, me.coachId)).limit(1);
  if (!row) return null;
  return { id: row.id, name: toUser(row).name };
}

/** Today's date key (YYYY-MM-DD) in the coach's local day. NOTE: this is NOT
 *  coachDayBounds().start sliced as ISO — that instant is local midnight in
 *  UTC, so slicing it gives the previous day. Take the local y/m/d instead. */
function todayKeyFor(offsetMin: number): string {
  const local = new Date(Date.now() + offsetMin * 60000);
  const y = local.getUTCFullYear();
  const m = String(local.getUTCMonth() + 1).padStart(2, "0");
  const d = String(local.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** 1 (trainee) — Today's assigned workout(s), next session, workout in progress. */
export async function traineeToday(me: UserRow) {
  const coach = await coachOf(me);
  const rules = await rulesFor(coach?.id ?? me.id);
  const todayKey = todayKeyFor(rules.utcOffsetMin);
  const [schedule, assignments, training] = await Promise.all([
    loadSchedule(me),
    loadAssignments(me),
    loadTraining(me, undefined, 7),
  ]);
  const workouts = training.workouts;
  const today = assignments
    .filter((a) => a.date === todayKey)
    .map((a) => ({ id: a.id, title: a.title, exercises: a.exercises.length, done: isAssignmentDone(a, workouts) }));
  const weekAgoKey = new Date(new Date(`${todayKey}T00:00:00Z`).getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const missed = assignments.filter((a) => a.date < todayKey && a.date >= weekAgoKey && !isAssignmentDone(a, workouts)).length;
  const now = new Date();
  const next = schedule.bookings
    .filter((b) => b.clientId === me.id && (b.status === "PENDING" || b.status === "CONFIRMED") && new Date(b.end) >= now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const active = workouts.filter((w) => w.status === "ACTIVE").sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  return {
    coachName: coach?.name ?? null,
    today,
    missed,
    nextBooking: next ? toVoiceBooking(next, coach?.name ?? "You", rules.utcOffsetMin, schedule.gyms) : null,
    activeWorkout: active ? { id: active.id, title: active.title, startedAt: active.startedAt } : null,
  };
}

/** 2 (trainee) — "How many credits do I have left?" */
export async function traineeCredits(me: UserRow) {
  if (!me.coachId) return { personal: true, credits: 0, bookable: 0 };
  const credits = clientCredits(me);
  const bookable = credits - (await reservedCount(me.id));
  return { personal: false, credits, bookable };
}

/** 3 (trainee) — Book a session with my own coach. Same rules as POST /api/bookings for a client:
 *  notice period, open slot, credits left, no overlap, travel buffer (not waived for clients). */
export async function bookOwnSession(me: UserRow, cmd: ParsedCommand, opts: { dryRun?: boolean } = {}) {
  const coach = await coachOf(me);
  if (!coach) return { error: "You don't have a coach assigned yet, so there's no one to book with. Link a coach first, then try again." };
  if (!cmd.date) return { error: "Which day? Say a day and a time, like Tuesday 6pm." };
  if (!cmd.time) return { error: "What time? Say a time, like 6pm." };
  const rules = await rulesFor(coach.id);
  const start = coachLocalToUtc(cmd.date, cmd.time, rules.utcOffsetMin);
  const end = new Date(start.getTime() + rules.sessionMinutes * 60000);
  if (start.getTime() < Date.now() + rules.noticeHours * 3600000)
    return { error: `Bookings need at least ${rules.noticeHours} hours notice.` };
  const schedule = await loadSchedule(me);
  if (!slotAllowed(start, rules, schedule.slots)) return { error: "That time isn't one of your coach's open slots. Try a time your coach has marked available." };
  const available = clientCredits(me) - (await reservedCount(me.id));
  if (available <= 0) return { error: "No session credits left. Ask your coach to top up your package." };

  const profile = toProfile(me);
  const gymId = schedule.gyms.find((g) => cmd.location && g.name.toLowerCase().includes(cmd.location.toLowerCase()))?.id
    ?? profile.defaultGymId
    ?? schedule.gyms[0]?.id
    ?? null;
  const customGym = !gymId ? (cmd.location ?? "") : "";
  if (!gymId && !customGym) return { error: "Where should this session be? I don't have a gym on file — say a location." };
  if (await hasConflict(coach.id, start, end)) return { error: "That time overlaps another session." };
  const travel = await travelCheck(coach.id, start, end, requestLoc({ gymId, customGym: customGym || undefined }), rules, undefined, false);
  if (travel) return { error: travel };
  // The voice assistant reads the booking back first; it books (with every check run again) only after the client taps Confirm.
  if (opts.dryRun) return { preview: { coachName: coach.name, when: await whenText(coach.id, start), location: gymId ? (schedule.gyms.find((g) => g.id === gymId)?.name ?? "your gym") : customGym } };

  const d = await db();
  const id = `b_${randomUUID()}`;
  const [row] = await d
    .insert(bookings)
    .values({
      id,
      coachId: coach.id,
      clientId: me.id,
      startAt: start,
      endAt: end,
      status: rules.autoConfirm ? "CONFIRMED" : "PENDING",
      focus: "Full Body",
      createdBy: "CLIENT",
      detailsEnc: sealDetails(id, { notes: "", customGym: customGym || undefined, gymId }),
    })
    .returning();
  await logCredit({ clientId: me.id, coachId: coach.id, pool: "SESSION", kind: "RESERVED", delta: 0, sessionType: "1-on-1 PT", label: `1-on-1 session · ${await whenText(coach.id, start)}` });
  return { booking: toVoiceBooking(toBooking(row), coach.name, rules.utcOffsetMin, schedule.gyms), autoConfirm: rules.autoConfirm };
}

/** Build the sets for a workout started from an assignment, mirroring startWorkout() in src/lib/store.ts:
 *  one blank set per planned set, with the coach's target weight / reps / duration pre-filled. */
function setsFromPlan(plan: { exerciseId: string; sets: number; weight?: number; repMin: number; repMax: number; durationSec?: number; distanceKm?: number }[]) {
  return plan.map((te) => ({
    id: `we_${randomUUID()}`,
    exerciseId: te.exerciseId,
    sets: Array.from({ length: Math.max(1, te.sets) }, () => ({
      id: `s_${randomUUID()}`,
      type: "N" as const,
      done: false,
      ...(te.weight ? { weight: te.weight } : {}),
      ...(te.repMax || te.repMin ? { reps: te.repMax || te.repMin } : {}),
      ...(te.durationSec ? { durationSec: te.durationSec } : {}),
      ...(te.distanceKm ? { distanceKm: te.distanceKm } : {}),
    })),
  }));
}

/** 4a (trainee) — "Start my workout": an ACTIVE workout, from today's assignment if one is undone, else a blank one. */
export async function startOwnWorkout(me: UserRow) {
  const training = await loadTraining(me, undefined, 30);
  // Only the speaker's own workouts: a coach's list also holds their clients' (a live floor session is not "my workout").
  const active = training.workouts.filter((w) => w.status === "ACTIVE" && w.clientId === me.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (active) return { error: `You already have a workout in progress: ${active.title}. Open it to continue, or say "finish my workout" when you're done.`, workoutId: active.id };
  const coach = await coachOf(me);
  const rules = await rulesFor(coach?.id ?? me.id);
  const todayKey = todayKeyFor(rules.utcOffsetMin);
  const assignments = (await loadAssignments(me)).filter((a) => a.clientId === me.id);
  const assignment = assignments
    .filter((a) => a.date === todayKey && !isAssignmentDone(a, training.workouts))
    .sort((a, b) => a.title.localeCompare(b.title))[0] ?? null;
  const now = new Date();
  const title = assignment?.title ?? `Workout ${new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "short" }).format(now)}`;
  const profile = toProfile(me);
  const w = await putWorkout(
    me,
    {
      id: `w_${randomUUID()}`,
      clientId: me.id,
      title,
      startedAt: now.toISOString(),
      liveStartedAt: now.toISOString(),
      durationSec: 0,
      status: "ACTIVE",
      gymId: profile.defaultGymId ?? null,
      notes: "",
      loggedBy: me.role === "CLIENT" ? "CLIENT" : "TRAINER",
      loggedById: me.id,
      ...(assignment?.templateId ? { templateId: assignment.templateId } : {}),
      ...(assignment ? { assignmentId: assignment.id } : {}),
      exercises: assignment ? setsFromPlan(assignment.exercises) : [],
    },
    "insert-only",
  );
  return { workout: { id: w.id, title: w.title, exercises: w.exercises.length }, fromAssignment: assignment?.title ?? null };
}

/** 4b (trainee) — "Finish my workout" / "Log my workout": mark the in-progress workout DONE,
 *  mirroring finishWorkout() in src/lib/store.ts (duration from live start, empty sets dropped). */
export async function finishOwnWorkout(me: UserRow) {
  const training = await loadTraining(me, undefined, 30);
  const active = training.workouts.filter((w) => w.status === "ACTIVE" && w.clientId === me.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (!active) return { error: "You don't have a workout in progress. Say \"start my workout\" first." };
  const live = active.liveStartedAt ? Math.round((Date.now() - new Date(active.liveStartedAt).getTime()) / 1000) : active.durationSec;
  const durationSec = Math.max(60, live);
  const exercises = active.exercises
    .map((we) => ({ ...we, sets: we.sets.filter((s) => s.done) }))
    .filter((we) => we.sets.length > 0);
  const done = await putWorkout(me, { ...active, status: "DONE", liveStartedAt: undefined, durationSec, exercises });
  const setsDone = exercises.reduce((n, we) => n + we.sets.length, 0);
  return { workout: { id: done.id, title: done.title, durationSec, setsDone } };
}

/** 5 (trainee) — "Show my progress": this week's done workouts / sets, week streak, latest workout, latest weight. */
export async function traineeProgress(me: UserRow) {
  const [training, body] = await Promise.all([loadTraining(me, undefined, 90), loadBody(me)]);
  const done = doneWorkouts(training.workouts, me.id);
  const now = new Date();
  const week = weeklyBuckets(done, new Map(), 1, now)[0] ?? { workouts: 0, sets: 0 };
  const streak = weekStreak(done, now);
  const latest = done.length ? done[done.length - 1] : null;
  // Own check-ins only (a coach's list also holds their clients').
  const mineMetrics = body.metrics.filter((m) => m.clientId === me.id);
  const latestWeight = mineMetrics.find((m) => m.weightKg !== undefined) ?? null;
  return {
    thisWeek: { workouts: week.workouts, sets: week.sets },
    streakWeeks: streak,
    totalWorkouts: done.length,
    latestWorkout: latest ? { title: latest.title, date: latest.startedAt.slice(0, 10), sets: workoutSetCount(latest) } : null,
    latestWeight: latestWeight ? { kg: latestWeight.weightKg, date: latestWeight.date } : null,
    checkIns: mineMetrics.length,
  };
}

/* ============================================================================
 * Solo only (someone training on their own: no coach, sessions or credits).
 * Local commands: nothing here calls an AI model. Same rule as the rest of this file:
 * the signed-in person's own data, and no name or id is ever taken from the transcript.
 * ========================================================================== */

/** "Log my weight 72.5": a body-weight check-in for today (the same record as Progress → Body). */
export async function logOwnWeight(me: UserRow, cmd: ParsedCommand) {
  if (cmd.weightBad) return { error: "That doesn't sound like a body weight. Say it in kilos, like \"log my weight 72.5\"." };
  if (cmd.weightKg === undefined) return { error: "What is your weight? Say, for example, \"log my weight 72.5\"." };
  const rules = await rulesFor(me.id);
  const date = todayKeyFor(rules.utcOffsetMin);
  const m = await putMetric(me, { id: `m_${randomUUID()}`, clientId: me.id, date, weightKg: cmd.weightKg, loggedBy: me.role === "CLIENT" ? "CLIENT" : "TRAINER" });
  // Compare with the check-in before this one, so the reply can say which way it went (own check-ins only).
  const body = await loadBody(me);
  const earlier = body.metrics.filter((x) => x.clientId === me.id && x.id !== m.id && x.weightKg !== undefined).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  return { weight: { kg: cmd.weightKg, date }, previous: earlier ? { kg: earlier.weightKg as number, date: earlier.date } : null };
}

/** "What did I do last workout?": the most recent finished workout. */
export async function lastWorkout(me: UserRow) {
  const training = await loadTraining(me, undefined, 90);
  const done = doneWorkouts(training.workouts, me.id);
  const w = done.length ? done[done.length - 1] : null;
  if (!w) return { workout: null };
  const rules = await rulesFor(me.id);
  const today = todayKeyFor(rules.utcOffsetMin);
  const date = w.startedAt.slice(0, 10);
  const daysAgo = Math.max(0, Math.round((new Date(`${today}T00:00:00Z`).getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86400000));
  return {
    workout: {
      title: w.title,
      date,
      daysAgo,
      sets: workoutSetCount(w),
      exercises: w.exercises.filter((e) => e.sets.some((s) => s.done)).length,
      minutes: Math.round(w.durationSec / 60),
    },
  };
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const exName = new Map(SEED_EXERCISES.map((e) => [e.id, e.name]));

/**
 * "What's my plan today?": today's workout from the AI trainer's plan for this week.
 * This is an AI trainer feature, so it needs the AI trainer plan (once the owner switches the paid plans on): without it the reply says
 * so and nothing from the plan is read.
 */
export async function aiPlanToday(me: UserRow) {
  const access = await aiPlanView(me);
  if (!access.trainer) return { locked: true as const, price: access.prices.TRAINER };
  const view = await trainerView(me);
  if (!view.ready) return { error: "You haven't set up your AI trainer yet. Open the AI trainer tab, answer a few questions, and your plan appears there." };
  if (view.paused) return { error: "Your AI trainer plan is paused. Open the AI trainer tab for what to do next." };
  if (!view.plan) return { error: "You don't have a plan for this week yet. Open the AI trainer tab to build it." };
  if (view.planIsOld) return { error: "Your plan is from an earlier week. Open the AI trainer tab to build this week's." };
  const plan = view.plan;
  const today = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Asia/Singapore" }).format(new Date());
  const show = (d: (typeof plan.days)[number]) => ({
    name: d.name,
    focus: d.focus,
    exercises: d.exercises.map((e) => ({ name: exName.get(e.exerciseId) ?? "an exercise", sets: e.sets, reps: e.durationSec ? `${Math.round(e.durationSec / 60)} min` : e.repMin === e.repMax ? `${e.repMin}` : `${e.repMin}-${e.repMax}` })),
  });
  const todays = plan.days.find((d) => d.suggestedDay === today);
  if (todays) return { today: show(todays), workoutsThisWeek: plan.days.length };
  // Nothing on today: the next planned day later this week, else just how many workouts the week has.
  const after = WEEK.slice(WEEK.indexOf(today) + 1);
  const next = plan.days.filter((d) => d.suggestedDay && after.includes(d.suggestedDay)).sort((a, b) => WEEK.indexOf(a.suggestedDay!) - WEEK.indexOf(b.suggestedDay!))[0];
  return { today: null, next: next ? { ...show(next), day: next.suggestedDay! } : null, workoutsThisWeek: plan.days.length };
}

export { loadClientFor };
