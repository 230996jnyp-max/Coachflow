import { NextResponse } from "next/server";
import { aiPlanView } from "@/lib/server/aiPlan";
import { isSoloUser } from "@/lib/server/aiTrainer";
import { runVoiceModel } from "@/lib/server/voiceModel";
import { requireUser } from "@/lib/server/auth";
import { badRequest, forbidden, readJson, route } from "@/lib/server/http";
import { URGENT_WORDS } from "@/lib/aiTrainer";
import { parseVoiceCommand, SOLO_EXAMPLE_COMMANDS } from "@/lib/voice/parse";
import { aiPlanToday, finishOwnWorkout, lastWorkout, logOwnWeight, startOwnWorkout, traineeProgress, traineeToday } from "@/lib/server/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAIN = /\b(hurt\w*|pain\w*|injur\w*|sprain\w*|strain(?:ed)?|pulled (?:a|my)|dizz\w*|faint\w*|numb\w*|tingl\w*|chest (?:pain|tight\w*))\b/i;
const kg = (n: number) => `${Math.round(n * 10) / 10} kg`;
const when = (daysAgo: number) => (daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`);

/**
 * POST { transcript } — the voice assistant for people training on their own.
 *
 * What the parser in src/lib/voice/parse.ts knows is answered locally by the server tools in src/lib/server/voice.ts: free, no AI model,
 * no API key. Anything else goes to Claude (src/lib/server/voiceModel.ts) ONLY for someone with the AI assistant plan (S$30 a month, or
 * the free time the owner grants); everyone else gets "I didn't catch that" with the examples. The signed-in person's session cookie
 * is the only identity: no name or id is ever taken from what was said, so it can only read and change their own data.
 *
 * Not offered to coaches, gyms or the clients of a coach (403). The command that reads the AI trainer's plan ("what's my plan
 * today?") needs the AI trainer plan once the owner has switched the paid plans on; the other local commands are free.
 */
export const POST = route(async (req) => {
  const me = await requireUser();
  if (!isSoloUser(me)) throw forbidden("The voice assistant is for people training on their own.");
  const body = await readJson(req);
  const transcript = typeof body.transcript === "string" ? body.transcript.trim().slice(0, 500) : "";
  if (!transcript) throw badRequest("No transcript was given.");
  const reply =(intent: string, text: string, data: unknown = null, extra: Record<string, unknown> = {}) => NextResponse.json({ intent, transcript, reply: text, data, ...extra });

  // Pain or an injury is never a command and never reaches an AI model: the same answer for everyone, in the AI trainer's own words.
  if (PAIN.test(transcript)) {
    return reply(
      "safety",
      URGENT_WORDS.test(transcript)
        ? "That sounds serious. Stop what you're doing, and if it is sharp, getting worse, or comes with chest pain, dizziness, numbness or trouble breathing, see a doctor now."
        : "Sorry to hear that. Stop anything that hurts and don't train through sharp or growing pain. If it doesn't settle, see a doctor or physio. To pause your AI trainer plan, open the AI trainer tab and tap Something hurts.",
      null,
      { safety: true },
    );
  }
  const cmd = parseVoiceCommand(transcript, new Date(), "trainee");

  switch (cmd.intent) {
    case "my-workout": {
      const r = await traineeToday(me);
      const parts: string[] = [];
      if (r.activeWorkout) parts.push(`Your ${r.activeWorkout.title} workout is in progress. Say "finish my workout" when you're done.`);
      if (r.today.length) parts.push(`Planned for today: ${r.today.map((a) => `${a.title} (${a.exercises} exercises${a.done ? ", done" : ""})`).join("; ")}.`);
      else if (!r.activeWorkout) parts.push(`Nothing is planned for today. Say "start my workout" to begin one, or ask "what's my plan today?" for your AI trainer plan.`);
      if (r.missed) parts.push(`You have ${r.missed} missed workout${r.missed === 1 ? "" : "s"} from the last week.`);
      return reply("my-workout", parts.join(" "), r);
    }
    case "my-credits":
      return reply("my-credits", "You train on your own, so you don't use session credits.");
    case "book-own":
      return reply("book-own", `You train on your own, so there are no coach sessions to book. Say "start my workout" to train now.`);
    case "start-workout": {
      const r = await startOwnWorkout(me);
      if (r.error || !r.workout) return reply("start-workout", r.error ?? "That didn't work. Please try again.");
      return reply("start-workout", `Started your workout: ${r.workout.title}${r.fromAssignment ? " (from your plan)" : ""}. Open it to log your sets, and say "finish my workout" when you're done.`, r);
    }
    case "finish-workout": {
      const r = await finishOwnWorkout(me);
      if (r.error || !r.workout) return reply("finish-workout", r.error ?? "That didn't work. Please try again.");
      return reply("finish-workout", `Nice work. ${r.workout.title} is logged: ${r.workout.setsDone} sets in about ${Math.round(r.workout.durationSec / 60)} minutes.`, r);
    }
    case "my-progress": {
      const r = await traineeProgress(me);
      const parts = [
        `This week: ${r.thisWeek.workouts} workout${r.thisWeek.workouts === 1 ? "" : "s"}, ${r.thisWeek.sets} sets.`,
        `Week streak: ${r.streakWeeks}. ${r.totalWorkouts} workout${r.totalWorkouts === 1 ? "" : "s"} logged in total.`,
      ];
      if (r.latestWorkout) parts.push(`Latest: ${r.latestWorkout.title} on ${r.latestWorkout.date} (${r.latestWorkout.sets} sets).`);
      if (r.latestWeight) parts.push(`Latest weight check-in: ${kg(r.latestWeight.kg as number)} on ${r.latestWeight.date}.`);
      else if (r.checkIns === 0) parts.push(`No body check-ins yet. Say "log my weight 72.5" to add one.`);
      return reply("my-progress", parts.join(" "), r);
    }
    case "log-weight": {
      const r = await logOwnWeight(me, cmd);
      if (r.error || !r.weight) return reply("log-weight", r.error ?? "That didn't work. Please try again.");
      const diff = r.previous ? Math.round((r.weight.kg - r.previous.kg) * 10) / 10 : null;
      const trend = diff === null ? "That's your first weight check-in." : diff === 0 ? `Same as your last check-in on ${r.previous!.date}.` : `${Math.abs(diff)} kg ${diff < 0 ? "down" : "up"} from ${r.previous!.date}.`;
      return reply("log-weight", `Logged your weight: ${kg(r.weight.kg)}. ${trend}`, r);
    }
    case "last-workout": {
      const r = await lastWorkout(me);
      if (!r.workout) return reply("last-workout", `You haven't finished a workout yet. Say "start my workout" to begin your first.`, r);
      const w = r.workout;
      return reply("last-workout", `Your last workout was ${w.title}, ${when(w.daysAgo)}: ${w.sets} sets across ${w.exercises} exercise${w.exercises === 1 ? "" : "s"}, about ${w.minutes} minutes.`, r);
    }
    case "plan-today": {
      const r = await aiPlanToday(me);
      if (r.locked) return reply("plan-today", `Reading your AI trainer plan needs the AI trainer subscription, S$${r.price / 100} a month. Open the AI trainer tab to choose it.`, null, { upgrade: true });
      if (r.error) return reply("plan-today", r.error);
      const list = (d: { exercises: { name: string; sets: number; reps: string }[] }) => d.exercises.map((e) => `${e.name} ${e.sets} by ${e.reps}`).join(", ");
      if (r.today) return reply("plan-today", `Today's plan is ${r.today.name}, ${r.today.focus}: ${list(r.today)}.`, r);
      if (r.next) return reply("plan-today", `Nothing planned today. Your next workout is ${r.next.name} on ${r.next.day}: ${list(r.next)}.`, r);
      return reply("plan-today", `Nothing planned for the rest of this week. Your plan has ${r.workoutsThisWeek} workout${r.workoutsThisWeek === 1 ? "" : "s"} this week.`, r);
    }
    default: {
      // The parser doesn't know it. Someone with the AI assistant plan gets Claude (a plan they bought, or the free time the owner
      // grants); when the paid plans are not switched on yet nobody does, so nothing here can cost money before then.
      const access = await aiPlanView(me);
      if (access.assistantVia === "paid" || access.assistantVia === "free") {
        const m = await runVoiceModel(me, transcript);
        if (m) return reply("model", m.reply, m.data, { via: "model", ...(m.limited ? { limited: true } : {}) });
      }
      const hint = access.enforced && access.eligible && !access.assistant ? " To ask in your own words, get the AI assistant plan (S$30 a month) in the AI trainer tab." : "";
      return reply("unknown", `I didn't catch that. Try one of these: ${SOLO_EXAMPLE_COMMANDS.map((c) => `"${c}"`).join(", ")}.${hint}`, null, hint ? { upgrade: true } : {});
    }
  }
});
