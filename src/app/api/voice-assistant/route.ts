import { NextResponse } from "next/server";
import { AI_PLAN_CENTS } from "@/lib/aiPlan";
import { aiPlanView } from "@/lib/server/aiPlan";
import { runStaffVoiceModel, runVoiceModel } from "@/lib/server/voiceModel";
import { requireUser } from "@/lib/server/auth";
import { badRequest, readJson, route } from "@/lib/server/http";
import type { UserRow } from "@/lib/server/schema";
import { URGENT_WORDS } from "@/lib/aiTrainer";
import { COACH_EXAMPLE_COMMANDS, parseVoiceCommand, SOLO_EXAMPLE_COMMANDS, TRAINEE_EXAMPLE_COMMANDS, type ParsedCommand } from "@/lib/voice/parse";
import { money, type VoiceAccessView } from "@/lib/voicePlan";
import { voiceAccess } from "@/lib/server/voicePlan";
import { aiPlanToday, finishOwnWorkout, lastWorkout, logOwnWeight, startOwnWorkout, traineeCredits, traineeProgress, traineeToday, unpaidThisWeek } from "@/lib/server/voice";
import {
  classFill,
  clientSummary,
  coachDay,
  coachPerformance,
  confirmVoice,
  gymDay,
  gymMoney,
  lowCredits,
  nextUp,
  prepareBook,
  prepareCancel,
  prepareMove,
  prepareOwnBook,
  type Prepared,
} from "@/lib/server/voiceStaff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAIN = /\b(hurt\w*|pain\w*|injur\w*|sprain\w*|strain(?:ed)?|pulled (?:a|my)|dizz\w*|faint\w*|numb\w*|tingl\w*|chest (?:pain|tight\w*))\b/i;
const kg = (n: number) => `${Math.round(n * 10) / 10} kg`;
const when = (daysAgo: number) => (daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** Spoken lists: the first few, then how many more. */
const listOf = (items: string[], max = 4) => (items.length <= max ? items.join("; ") : `${items.slice(0, max).join("; ")}; and ${items.length - max} more`);
const quoted = (xs: string[]) => xs.map((c) => `"${c}"`).join(", ");

type Answer = { intent: string; reply: string; data?: unknown; extra?: Record<string, unknown> };
const say = (intent: string, reply: string, data: unknown = null, extra: Record<string, unknown> = {}): Answer => ({ intent, reply, data, extra });
/** Flow mode: not a command (and nothing for Claude), so the help chat answers. */
/**
 * Flow mode: not a command (and nothing for Claude), so the help chat answers. `fallback` is what Flow shows instead if the help chat has
 * no answer either: what the free commands can do and, where something can be bought, what the AI add-on would do.
 */
const passOn = (fallback: string, upgrade = false): Answer => say("unknown", "", null, { pass: true, fallback, ...(upgrade ? { upgrade: true } : {}) });
/** A change that waits for the person to tap Confirm. */
const toConfirm = (intent: string, r: Prepared | { error: string }): Answer => ("error" in r ? say(intent, r.error) : say(intent, `${r.summary} Tap Confirm to go ahead.`, null, { confirm: { action: r.action, summary: r.summary, token: r.token } }));

/**
 * POST { transcript } or { confirm: token } — the voice assistant.
 *
 * Who is speaking decides what it can do (lib/server/voicePlan.ts voiceAccess):
 *  - someone training on their own: their own workouts, progress and weight; Claude with the AI trainer plan (S$30 a month, includes the AI assistant);
 *  - a coach's client: the basic commands on their own data, free; booking with their coach is read back first. Never Claude;
 *  - a coach: their day, a client's details, unpaid and low-credit clients, and booking, moving and cancelling, which are read back
 *    and only happen when they tap Confirm (POST { confirm }). A gym's owner or admin also gets the gym commands their role allows.
 *    All of that is free; asking in your own words (Claude) needs the S$10 coach plan, the gym's S$10 plan, or being the app owner.
 * What the parser in lib/voice/parse.ts knows is answered here without any AI model. The session cookie is the only identity: no id
 * is taken from what was said, and names are matched only against the coach's own clients. Pain is never a command.
 */
export const POST = route(async (req) => {
  const me = await requireUser();
  const body = await readJson(req);
  const access = await voiceAccess(me);

  // Step two of a read-back: the token holds exactly what was read out, sealed to this person for five minutes.
  if (body.confirm !== undefined) {
    const r = await confirmVoice(me, body.confirm);
    if ("error" in r) return NextResponse.json({ intent: "confirm", reply: r.error, data: null, failed: true });
    return NextResponse.json({ intent: r.intent, reply: r.reply, data: null, changed: true });
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim().slice(0, 500) : "";
  if (!transcript) throw badRequest("No transcript was given.");
  // mode "flow": the Flow assistant (lib/flowRules.ts) asks the commands first and, for what isn't one, hands over to the help chat. Anything
  // that is neither a command nor something Claude answered comes back as { pass: true } instead of "I didn't catch that".
  const flow = body.mode === "flow";
  const answer =
    PAIN.test(transcript) && access.speaker !== "coach"
      ? painAnswer(transcript, access.speaker === "client")
      : access.speaker === "solo"
        ? await soloCommand(me, transcript, flow)
        : access.speaker === "client"
          ? await clientCommand(me, transcript, flow)
          : await coachCommand(me, transcript, access, flow);
  return NextResponse.json({ intent: answer.intent, transcript, reply: answer.reply, data: answer.data ?? null, ...(answer.extra ?? {}) });
});

/** Pain or an injury is never a command and never reaches an AI model: the same answer for everyone, in the AI trainer's own words. */
function painAnswer(transcript: string, hasCoach: boolean): Answer {
  return say(
    "safety",
    URGENT_WORDS.test(transcript)
      ? "That sounds serious. Stop what you're doing, and if it is sharp, getting worse, or comes with chest pain, dizziness, numbness or trouble breathing, see a doctor now."
      : `Sorry to hear that. Stop anything that hurts and don't train through sharp or growing pain. If it doesn't settle, see a doctor or physio.${hasCoach ? " Let your coach know too." : " To pause your AI trainer plan, open the AI trainer tab and tap Something hurts."}`,
    null,
    { safety: true },
  );
}

/* ------------------------------ own data (solo and clients) ------------------------------ */

/** Commands on the person's own data that solo users and a coach's clients share. null: not one of these. */
async function ownCommand(me: UserRow, cmd: ParsedCommand): Promise<Answer | null> {
  switch (cmd.intent) {
    case "start-workout": {
      const r = await startOwnWorkout(me);
      if (r.error || !r.workout) return say("start-workout", r.error ?? "That didn't work. Please try again.");
      return say("start-workout", `Started your workout: ${r.workout.title}${r.fromAssignment ? " (from your plan)" : ""}. Open it to log your sets, and say "finish my workout" when you're done.`, r, { changed: true });
    }
    case "finish-workout": {
      const r = await finishOwnWorkout(me);
      if (r.error || !r.workout) return say("finish-workout", r.error ?? "That didn't work. Please try again.");
      return say("finish-workout", `Nice work. ${r.workout.title} is logged: ${r.workout.setsDone} sets in about ${Math.round(r.workout.durationSec / 60)} minutes.`, r, { changed: true });
    }
    case "my-progress": {
      const r = await traineeProgress(me);
      const parts = [`This week: ${plural(r.thisWeek.workouts, "workout")}, ${r.thisWeek.sets} sets.`, `Week streak: ${r.streakWeeks}. ${plural(r.totalWorkouts, "workout")} logged in total.`];
      if (r.latestWorkout) parts.push(`Latest: ${r.latestWorkout.title} on ${r.latestWorkout.date} (${r.latestWorkout.sets} sets).`);
      if (r.latestWeight) parts.push(`Latest weight check-in: ${kg(r.latestWeight.kg as number)} on ${r.latestWeight.date}.`);
      else if (r.checkIns === 0) parts.push(`No body check-ins yet. Say "log my weight 72.5" to add one.`);
      return say("my-progress", parts.join(" "), r);
    }
    case "log-weight": {
      const r = await logOwnWeight(me, cmd);
      if (r.error || !r.weight) return say("log-weight", r.error ?? "That didn't work. Please try again.");
      const diff = r.previous ? Math.round((r.weight.kg - r.previous.kg) * 10) / 10 : null;
      const trend = diff === null ? "That's your first weight check-in." : diff === 0 ? `Same as your last check-in on ${r.previous!.date}.` : `${Math.abs(diff)} kg ${diff < 0 ? "down" : "up"} from ${r.previous!.date}.`;
      return say("log-weight", `Logged your weight: ${kg(r.weight.kg)}. ${trend}`, r, { changed: true });
    }
    case "last-workout": {
      const r = await lastWorkout(me);
      if (!r.workout) return say("last-workout", `You haven't finished a workout yet. Say "start my workout" to begin your first.`, r);
      const w = r.workout;
      return say("last-workout", `Your last workout was ${w.title}, ${when(w.daysAgo)}: ${w.sets} sets across ${plural(w.exercises, "exercise")}, about ${w.minutes} minutes.`, r);
    }
    default:
      return null;
  }
}

async function soloCommand(me: UserRow, transcript: string, flow = false): Promise<Answer> {
  const cmd = parseVoiceCommand(transcript, new Date(), "trainee");
  const own = await ownCommand(me, cmd);
  if (own) return own;
  switch (cmd.intent) {
    case "my-workout": {
      const r = await traineeToday(me);
      const parts: string[] = [];
      if (r.activeWorkout) parts.push(`Your ${r.activeWorkout.title} workout is in progress. Say "finish my workout" when you're done.`);
      if (r.today.length) parts.push(`Planned for today: ${r.today.map((a) => `${a.title} (${a.exercises} exercises${a.done ? ", done" : ""})`).join("; ")}.`);
      else if (!r.activeWorkout) parts.push(`Nothing is planned for today. Say "start my workout" to begin one, or ask "what's my plan today?" for your AI trainer plan.`);
      if (r.missed) parts.push(`You have ${plural(r.missed, "missed workout")} from the last week.`);
      return say("my-workout", parts.join(" "), r);
    }
    case "my-credits":
      return say("my-credits", "You train on your own, so you don't use session credits.");
    case "book-own":
      return say("book-own", `You train on your own, so there are no coach sessions to book. Say "start my workout" to train now.`);
    case "plan-today": {
      const r = await aiPlanToday(me);
      if (r.locked) return say("plan-today", `Reading your AI trainer plan needs the AI trainer subscription, S$${r.price / 100} a month. Open the AI trainer tab to choose it.`, null, { upgrade: true });
      if (r.error) return say("plan-today", r.error);
      const list = (d: { exercises: { name: string; sets: number; reps: string }[] }) => d.exercises.map((e) => `${e.name} ${e.sets} by ${e.reps}`).join(", ");
      if (r.today) return say("plan-today", `Today's plan is ${r.today.name}, ${r.today.focus}: ${list(r.today)}.`, r);
      if (r.next) return say("plan-today", `Nothing planned today. Your next workout is ${r.next.name} on ${r.next.day}: ${list(r.next)}.`, r);
      return say("plan-today", `Nothing planned for the rest of this week. Your plan has ${plural(r.workoutsThisWeek ?? 0, "workout")} this week.`, r);
    }
    default: {
      // The parser doesn't know it. Someone with the AI trainer plan (or an older AI assistant plan) gets Claude (a plan they bought, or the free time the owner
      // grants); when the paid plans are not switched on yet nobody does, so nothing here can cost money before then.
      const access = await aiPlanView(me);
      if (access.assistantVia === "paid" || access.assistantVia === "free") {
        const m = await runVoiceModel(me, transcript);
        if (m) return say("model", m.reply, m.data, { via: "model", ...(m.limited ? { limited: true } : {}), ...(m.data.toolCalls.length ? { changed: true } : {}) });
      }
      const upsell = access.enforced && access.eligible && !access.assistant;
      const msg = upsell
        ? `I can't do that with the free commands. With the AI trainer plan (${money(AI_PLAN_CENTS.TRAINER)} a month, with the AI assistant included), I can answer in your own words, like "how did my week go?" or "what should I train today?". You can get it in the AI trainer tab. For now, try: ${quoted(SOLO_EXAMPLE_COMMANDS.slice(0, 3))}.`
        : `I can't do that yet. Try one of these: ${quoted(SOLO_EXAMPLE_COMMANDS)}.`;
      if (flow) return passOn(msg, upsell);
      return say("unknown", msg, null, upsell ? { upgrade: true } : {});
    }
  }
}

/* ------------------------------ a coach's client ------------------------------ */

async function clientCommand(me: UserRow, transcript: string, flow = false): Promise<Answer> {
  const cmd = parseVoiceCommand(transcript, new Date(), "trainee");
  const own = await ownCommand(me, cmd);
  if (own) return own;
  switch (cmd.intent) {
    case "my-workout":
    case "plan-today": {
      const r = await traineeToday(me);
      const parts: string[] = cmd.intent === "plan-today" ? ["Your coach sets your plan."] : [];
      if (r.activeWorkout) parts.push(`Your ${r.activeWorkout.title} workout is in progress. Say "finish my workout" when you're done.`);
      if (r.today.length) parts.push(`From your coach for today: ${r.today.map((a) => `${a.title} (${a.exercises} exercises${a.done ? ", done" : ""})`).join("; ")}.`);
      else if (!r.activeWorkout) parts.push("Nothing is set for today.");
      if (r.nextBooking) parts.push(`Your next session is ${r.nextBooking.dateLocal} at ${r.nextBooking.timeLocal}${r.nextBooking.location ? ` at ${r.nextBooking.location}` : ""}${r.nextBooking.status === "PENDING" ? ", waiting for your coach to confirm" : ""}.`);
      if (r.missed) parts.push(`You have ${plural(r.missed, "missed workout")} from the last week.`);
      return say(cmd.intent, parts.join(" "), r);
    }
    case "my-credits": {
      const r = await traineeCredits(me);
      return say("my-credits", `You have ${plural(Math.max(0, r.bookable), "session credit")} to book with${r.credits !== r.bookable ? ` (${r.credits} in total, some already booked)` : ""}.${r.bookable <= 0 ? " Ask your coach to top up your package." : ""}`, r);
    }
    case "book-own":
      return toConfirm("book-own", await prepareOwnBook(me, cmd));
    default:
      // Clients of a coach get the basic commands only (no AI model): their coach is the person to ask anything else.
      {
        const msg = `I can't do that yet. Try one of these: ${quoted(TRAINEE_EXAMPLE_COMMANDS)}. For anything else, message your coach.`;
        if (flow) return passOn(msg);
        return say("unknown", msg);
      }
  }
}

/* ------------------------------ coaches, gym owners and admins ------------------------------ */

async function coachCommand(me: UserRow, transcript: string, access: VoiceAccessView, flow = false): Promise<Answer> {
  const cmd = parseVoiceCommand(transcript, new Date(), "trainer");
  // Their own training (My training): start or finish their workout, log their weight, their progress, their last workout. Free, local,
  // and only ever about the speaker's own data (the parser needs "my" or "own", so a client is never read as the coach).
  const own = await ownCommand(me, cmd);
  if (own) return own;
  const g = access.gym;
  const notAllowed = (what: "today" | "classes" | "performance" | "money") =>
    !g ? "That's for a gym's owner and admins. You aren't in a gym on CoachFlow." : what === "money" ? "Only the gym's owner can ask about the gym's money." : "Your gym role doesn't allow that. Ask the gym's owner.";

  switch (cmd.intent) {
    case "today": {
      const r = await coachDay(me, cmd.date);
      if (!r.items.length) return say("today", `Nothing booked on ${r.label}.`, r);
      return say("today", `${r.label}: ${listOf(r.items.map((i) => `${i.time} ${i.kind === "class" ? `${i.title} class, ${i.booked} of ${i.capacity} booked` : i.title}${i.location ? ` at ${i.location}` : ""}`), 6)}.`, r);
    }
    case "next-up": {
      const r = await nextUp(me);
      if (!r) return say("next-up", "Nothing coming up in the next two weeks.", r);
      return say("next-up", `Next: ${r.kind === "class" ? `${r.title} class (${r.booked} of ${r.capacity} booked)` : r.title}, ${r.time}${r.location ? ` at ${r.location}` : ""}.`, r);
    }
    case "client": {
      const r = await clientSummary(me, cmd);
      if ("error" in r) return say("client", r.error ?? "I couldn't find that client.");
      const parts = [`${r.name}: ${plural(Math.max(0, r.bookableCredits), "credit")} to book with.`];
      parts.push(r.nextSession ? `Next session ${r.nextSession.when}${r.nextSession.location ? ` at ${r.nextSession.location}` : ""}.` : "No session booked.");
      if (r.lastWorkout) parts.push(`Last workout: ${r.lastWorkout.title}, ${when(r.lastWorkout.daysAgo)}. ${plural(r.workoutsLast7Days, "workout")} in the last 7 days.`);
      else parts.push("No workouts logged yet.");
      if (r.recentPain) parts.push(`Reported pain ${r.recentPain.level} out of 5${r.recentPain.areas.length ? ` (${r.recentPain.areas.join(", ")})` : ""} ${when(r.recentPain.daysAgo)}.`);
      if (r.unpaidOrders.length) parts.push(`Open payment: ${r.unpaidOrders.map((o) => `${o.name}, ${money(o.amountCents)}`).join("; ")}.`);
      return say("client", parts.join(" "), r);
    }
    case "unpaid": {
      const r = await unpaidThisWeek(me);
      if (!r.clients.length) return say("unpaid", "Everyone with a session this week has paid or has credits left.", r);
      return say("unpaid", `${plural(r.clients.length, "client")} to chase: ${listOf(r.clients.map((c) => `${c.name}: ${c.reason}`))}`, r);
    }
    case "low-credits": {
      const r = await lowCredits(me);
      if (!r.length) return say("low-credits", "Nobody is low on credits. Everyone has at least two sessions left to book.", { clients: r });
      return say("low-credits", `${plural(r.length, "client")} low on credits: ${listOf(r.map((c) => `${c.name}, ${Math.max(0, c.bookable)} left`), 6)}.`, { clients: r });
    }
    case "book":
      return toConfirm("book", await prepareBook(me, cmd));
    case "move":
      return toConfirm("move", await prepareMove(me, cmd));
    case "cancel":
      return toConfirm("cancel", await prepareCancel(me, cmd));

    case "gym-today": {
      if (!g?.today) return say("gym-today", notAllowed("today"));
      const r = await gymDay(me, cmd.date);
      if ("error" in r) return say("gym-today", r.error ?? "That didn't work.");
      const free = r.freeNow && /\bfree\b/i.test(transcript) ? (r.freeNow.length ? `Free right now: ${r.freeNow.join(", ")}.` : "Every coach is busy right now.") : "";
      if (free) return say("gym-today", free, r);
      const items = r.items.map((i) => `${i.time} ${i.coach}, ${i.what}`);
      return say("gym-today", `${r.gym}, ${r.label}: ${items.length ? `${plural(items.length, "booking")}. ${listOf(items, 6)}.` : "nothing booked."}${r.freeNow ? ` Free right now: ${r.freeNow.length ? r.freeNow.join(", ") : "nobody"}.` : ""}`, r);
    }
    case "class-fill": {
      if (!g?.classes) {
        // A coach outside a gym still gets their own classes.
        if (g) return say("class-fill", notAllowed("classes"));
      }
      const r = await classFill(me, transcript, cmd.date);
      if (!r.classes.length) return say("class-fill", r.searchedFor ? `I couldn't find a class matching "${r.searchedFor}" in that time.` : "No classes in that time.", r);
      return say("class-fill", listOf(r.classes.map((c) => `${c.title}, ${c.when}${g ? ` with ${c.coach}` : ""}: ${c.booked} of ${c.capacity} booked${c.pct !== null ? ` (${c.pct}%)` : ""}`)) + ".", r);
    }
    case "coach-performance": {
      if (!g?.performance) return say("coach-performance", notAllowed("performance"));
      const r = await coachPerformance(me);
      if ("error" in r) return say("coach-performance", r.error ?? "That didn't work.");
      if (!r.coaches.length) return say("coach-performance", "No coach activity in the last 30 days yet.", r);
      return say("coach-performance", `Last 30 days: ${listOf(r.coaches.map((c) => `${c.name}, ${plural(c.sessions30, "session")} (${c.sessionsPrev30} the month before), ${plural(c.classes30, "class")}${c.attendancePct !== null && c.attendancePct !== undefined ? `, ${c.attendancePct}% attendance` : ""}`))}.`, r);
    }
    case "gym-money": {
      if (!g?.money) return say("gym-money", notAllowed("money"));
      const r = await gymMoney(me);
      if ("error" in r) return say("gym-money", r.error ?? "That didn't work.");
      const top = r.byCoach.length ? ` By coach: ${listOf(r.byCoach.map((c) => `${c.name} ${money(c.cents)}`))}.` : "";
      return say("gym-money", `${r.month} so far: ${money(r.totalCents)} from ${plural(r.payments, "payment")}.${top}${r.openCount ? ` ${plural(r.openCount, "payment")} still open, ${money(r.openCents)}.` : ""}`, r);
    }

    default: {
      if (access.claude) {
        // Pain is never sent to the model: the coach is talking about a client, so point them to the client's health notes instead.
        if (PAIN.test(transcript)) return say("safety", "I can't advise on pain or injuries. Check the client's health notes, and if it's more than mild soreness, they should see a doctor or physio.", null, { safety: true });
        const m = await runStaffVoiceModel(me, transcript, access);
        if (m) return say("model", m.reply, m.data, { via: "model", ...(m.limited ? { limited: true } : {}), ...(m.confirm ? { confirm: { action: m.confirm.action, summary: m.confirm.summary, token: m.confirm.token } } : {}) });
      }
      const examples = [...COACH_EXAMPLE_COMMANDS.slice(0, 4), ...(g?.today ? ["What's on across the gym today?"] : [])];
      const can = 'I can answer in your own words, like "how is Sarah doing lately?", and suggest bookings for you to confirm';
      const hint =
        access.canBuy === "GYM"
          ? `With AI added to the voice assistant for the whole gym (${money(access.prices.GYM)} a month), ${can}. Add it from the plan strip below.`
          : access.canBuy === "COACH"
            ? `With the voice assistant add-on (${money(access.prices.COACH)} a month), ${can}. Add it from the plan strip below.`
            : access.enforced && !access.claude
              ? `Your gym's owner can add AI to the voice assistant for everyone (${money(access.prices.GYM)} a month): then ${can}.`
              : "";
      const msg = hint ? `I can't do that with the free commands. ${hint} For now, try: ${quoted(examples)}.` : `I can't do that yet. Try one of these: ${quoted(examples)}.`;
      const upgrade = access.canBuy !== null && !!hint;
      if (flow) return passOn(msg, upgrade);
      return say("unknown", msg, null, upgrade ? { upgrade: true } : {});
    }
  }
}
