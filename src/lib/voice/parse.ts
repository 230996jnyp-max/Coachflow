/**
 * Voice Assistant MVP — deterministic local command parser.
 *
 * This is deliberately NOT an AI model call. For the localhost test it parses
 * the transcript (from the Web Speech API, or typed into the fallback box)
 * into one of the 5 trainer commands, with no API key and no network call.
 *
 * The optional model hook lives in src/app/api/voice-assistant/route.ts:
 * set ANTHROPIC_API_KEY (or VOICE_MODEL_API_KEY) and the route can send
 * transcripts the parser cannot understand to Claude / Muse instead.
 * Nothing here invents a key, and no key is ever sent from the browser.
 *
 * All dates/times are the coach's local day in Asia/Singapore (UTC+8),
 * matching CoachFlow's default coach offset (utcOffsetMin 480 in
 * src/lib/server/schedule.ts). Times like "6pm" mean 18:00 local.
 */

export type VoiceIntent =
  | "today"
  | "book"
  | "unpaid"
  | "client"
  | "cancel"
  | "move"
  // Trainee-side intents (own data only — see src/lib/server/voice.ts).
  | "my-workout"
  | "my-credits"
  | "book-own"
  | "start-workout"
  | "finish-workout"
  | "my-progress"
  // Solo-only (people training on their own), all answered locally from their own data.
  | "log-weight"
  | "last-workout"
  | "plan-today"
  // Coach side, added for coaches and gyms.
  | "next-up"
  | "low-credits"
  // Gym owner / admin side (each needs a gym permission, checked on the server).
  | "gym-today"
  | "class-fill"
  | "coach-performance"
  | "gym-money"
  | "unknown";

/** Which side of the app the speaker is on. The parser is role-aware so a
 *  trainee can never produce a trainer intent (and vice versa); the API
 *  route enforces the same split again, server-side. */
export type VoiceRole = "trainer" | "trainee";

export interface ParsedCommand {
  intent: VoiceIntent;
  /** Client name as heard, e.g. "Sarah" / "Sarah Tan". */
  clientName?: string;
  /** YYYY-MM-DD in Asia/Singapore, when a day was given. */
  date?: string;
  /** 24h "HH:MM", when a time was given. */
  time?: string;
  /** Location as heard, e.g. "at Anytime Fitness Tampines". */
  location?: string;
  /** log-weight only: the weight said, converted to kilograms (undefined when no number was heard). */
  weightKg?: number;
  /** log-weight only: a number was said but it can't be a body weight (e.g. 7 or 900). */
  weightBad?: boolean;
  /** Move only: the day/time of the session being moved (the model path sets these;
   *  the local parser never does, so its behaviour is unchanged). */
  fromDate?: string;
  fromTime?: string;
  /** The transcript, cleaned up. */
  text: string;
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function sgToday(): Date {
  // Asia/Singapore wall-clock date, as a UTC date at midnight SGT.
  const now = new Date();
  // Singapore is UTC+8 with no daylight saving. (Don't use the machine's own offset: on a computer set to Singapore time it cancelled out.)
  const sg = new Date(now.getTime() + 480 * 60000);
  return new Date(Date.UTC(sg.getUTCFullYear(), sg.getUTCMonth(), sg.getUTCDate()));
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setUTCDate(out.getUTCDate() + n);
  return out;
}

/** Next occurrence of a weekday (today counts if it is that weekday and no "next" was said). */
function nextWeekday(from: Date, weekday: number, forceNext: boolean): Date {
  let delta = (weekday - from.getUTCDay() + 7) % 7;
  if (delta === 0 && forceNext) delta = 7;
  return addDays(from, delta);
}

function parseDay(text: string, today: Date): string | undefined {
  const t = text.toLowerCase();
  if (/\bthe day after tomorrow\b/.test(t)) return iso(addDays(today, 2));
  if (/\btomorrow\b/.test(t)) return iso(addDays(today, 1));
  if (/\btoday\b/.test(t)) return iso(today);
  const next = /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.exec(t);
  if (next) return iso(nextWeekday(today, WEEKDAYS.indexOf(next[1]), true));
  const wd = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.exec(t);
  if (wd) return iso(nextWeekday(today, WEEKDAYS.indexOf(wd[1]), false));
  // Explicit date: "24 November", "24 Nov", "24/11", "2026-11-24"
  const isoDate = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(t);
  if (isoDate) return `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;
  const dmy = /\b(\d{1,2})[\/\- ](?:november|nov|11)\b/.exec(t);
  if (dmy) return `${today.getUTCFullYear()}-11-${dmy[1].padStart(2, "0")}`;
  return undefined;
}

/** "6pm", "6:30pm", "18:00", "6", "half past six" (basic). Returns "HH:MM" or undefined. */
function parseTime(text: string): string | undefined {
  const t = text.toLowerCase();
  const hm = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/.exec(t);
  if (hm) {
    let h = Number(hm[1]);
    const m = hm[2] ? Number(hm[2]) : 0;
    if (hm[3] === "pm" && h < 12) h += 12;
    if (hm[3] === "am" && h === 12) h = 0;
    if (h > 23 || m > 59) return undefined;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const h24 = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(t);
  if (h24) return `${h24[1].padStart(2, "0")}:${h24[2]}`;
  return undefined;
}

function cleanName(raw: string): string | undefined {
  const name = raw
    .replace(/['’]s\b/g, "")
    .replace(/\b(for|on|at|to|my|the|a|an|session|booking|please)\b/gi, " ")
    .replace(/[^a-zA-Z .-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!name || name.length < 2) return undefined;
  return name;
}

/**
 * Extract the client name after a verb: strip the verb, drop filler words,
 * then take the first 1–2 words before any day / time / location keyword.
 * ("Book Sarah Tan for Tuesday 6pm" → "Sarah Tan"; "Cancel Sarah's session" → "Sarah")
 */
function extractClient(text: string, after: RegExp): string | undefined {
  const m = after.exec(text);
  if (!m) return undefined;
  const tail = m[1]
    .split(/\b(for|on|at|to|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)[0]
    .trim();
  const words = cleanName(tail)?.split(" ") ?? [];
  const nameWords = words.filter((w) => !/^(session|booking|class|my|the)$/i.test(w)).slice(0, 2);
  return nameWords.length ? nameWords.join(" ") : undefined;
}

export function parseVoiceCommand(raw: string, now = new Date(), role: VoiceRole = "trainer"): ParsedCommand {
  const text = raw.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  const today = sgToday();
  void now;

  // ----- Trainee side: only the trainee's own commands. -----
  if (role === "trainee") {
    // Solo — "Log my weight 72.5" / "I weigh 72 kilos" / "Weigh in 160 pounds". Checked first: it has its own words.
    if (/\b(log|record|enter|add|save|note)\b.*\bweight\b|\bi\s+weigh\b|\bi'?m\s+weighing\b|\bweigh(ed)?[- ]in\b|\bmy weight is\b/.test(lower)) {
      const n = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)?\b/.exec(lower);
      if (!n) return { intent: "log-weight", text };
      const raw = Number(n[1].replace(",", "."));
      const lbs = /^(lbs?|pounds?)$/.test(n[2] ?? "");
      const kg = Math.round((lbs ? raw / 2.20462 : raw) * 10) / 10;
      return kg >= 20 && kg <= 400 ? { intent: "log-weight", weightKg: kg, text } : { intent: "log-weight", weightBad: true, text };
    }
    // Solo — "What's my plan today?" / "What should I train today?" (the AI trainer's plan; the plan is part of the AI trainer plan)
    if (/\b(my|this week'?s?)\s+(plan|programme|program)\b|\bwhat should i (train|lift)\b|\bwhat should i do today\b|\bai trainer\b/.test(lower)) {
      return { intent: "plan-today", text };
    }
    // Solo — "What did I do last workout?" / "My last session"
    if (/\b(last|previous|latest|most recent)\s+(workout|session)\b|\bwhat did i (do|train|lift)\b/.test(lower)) {
      return { intent: "last-workout", text };
    }
    // 2 — "How many credits do I have left?" / "How many sessions do I have left?"
    if (/\b(how many (credits|sessions) (do i have|have i (got|left)|left)|credits (do i have|left|have i)|sessions (left|do i have)|my credits|my sessions left)\b/.test(lower)) {
      return { intent: "my-credits", text };
    }
    // 5 — "Show my progress" / "How am I doing?"
    if (/\b(progress|how am i doing|my stats|my results|how have i been doing)\b/.test(lower)) {
      return { intent: "my-progress", text };
    }
    // 1 — "What's my workout today?" / "What's my next session?" / "When is my next session?"
    if (
      /\b(what'?s my workout|my workout today|what workout|what'?s my next session|when'?s my next session|when is my next session|do i have a session|my next session|what'?s on today|what do i have today)\b/.test(lower)
    ) {
      return { intent: "my-workout", text };
    }
    // 4 — "Start my workout" / "Finish my workout" / "Log my workout"
    if (/\b(finish|complete|end|done with)\b.*\b(workout|session)\b/.test(lower) || /\b(i'?m done|workout'?s done)\b/.test(lower)) {
      return { intent: "finish-workout", text };
    }
    if (/\b(start|begin|log)\b.*\b(workout|session)\b/.test(lower) || /\bstart (today'?s )?workout\b/.test(lower)) {
      // "Log my workout" means: finish the workout in progress (the sets
      // are logged in the app) — see finishOwnWorkout in voice.ts.
      return { intent: lower.includes("log") ? "finish-workout" : "start-workout", text };
    }
    // 3 — "Book a session with my coach for Tuesday 6pm" / "Book me in for tomorrow 7am"
    if (/\b(book|schedule)\b/.test(lower)) {
      const location = /\bat\s+([a-z][a-z0-9 ,.'-]+)$/.exec(lower)?.[1]?.trim();
      return {
        intent: "book-own",
        date: parseDay(lower, today),
        time: parseTime(lower),
        location: location && !/^(6|7|8|9|10|11|12)\b/.test(location) ? location : undefined,
        text,
      };
    }
    return { intent: "unknown", text };
  }

  // A coach's, owner's or gym admin's OWN training (My training). Checked first, and each one needs "my" or "own" so a client's weight or
  // workout ("show Sarah's progress", "add Sarah's weight") can never be read as the coach's.
  if (/\b(log|record|enter|add|save|note)\b.*\b(my|own)\b.*\bweight\b|\bi\s+weigh\b|\bi'?m\s+weighing\b|\bmy weight is\b/.test(lower)) {
    const n = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)?\b/.exec(lower);
    if (!n) return { intent: "log-weight", text };
    const num = Number(n[1].replace(",", "."));
    const lbs = /^(lbs?|pounds?)$/.test(n[2] ?? "");
    const kg = Math.round((lbs ? num / 2.20462 : num) * 10) / 10;
    return kg >= 20 && kg <= 400 ? { intent: "log-weight", weightKg: kg, text } : { intent: "log-weight", weightBad: true, text };
  }
  if (/\b(finish|complete|end|done with|log)\b.*\b(my|own)\b.*\b(workout|training)\b/.test(lower)) return { intent: "finish-workout", text };
  if (/\b(start|begin)\b.*\b(my|own)\b.*\b(workout|training)\b/.test(lower)) return { intent: "start-workout", text };
  if (/\b(my|own)\s+(last|previous|latest|most recent)\s+(workout|training)\b|\bwhat did i (do|train|lift)\b/.test(lower)) return { intent: "last-workout", text };
  if (/\bmy (own )?(progress|training stats)\b|\bhow am i doing\b|\bhow'?s my training\b|\bmy training (progress|this week)\b/.test(lower)) return { intent: "my-progress", text };

  // Gym owner / admin — checked first: these mention the gym or the team, and would otherwise read as a coach's own day.
  if (/\bhow much (money )?(did|have) (we|the gym) (take|taken|make|made|earn|earned|bring|brought)\b|\b(gym'?s? )?(revenue|takings|income|turnover)\b|\bhow much did we (take|make)\b/.test(lower)) {
    return { intent: "gym-money", text };
  }
  if (/\bhow (did|are|have|is) (the |my |our )?(coaches|team|trainers)\b|\b(coach|coaches|team|trainer)'?s? performance\b|\bwhich coach (did|has|had|is)\b|\bbest coach\b/.test(lower)) {
    return { intent: "coach-performance", text };
  }
  if (/\bhow full\b|\bhalf full\b|\bunder[- ]?filled\b|\bclass(es)? (fill|bookings|occupancy)\b|\bhow many (people )?(are )?(booked|signed up|in)\b.*\bclass\b|\bclass(es)? (under|below|less than) half\b/.test(lower)) {
    return { intent: "class-fill", date: parseDay(lower, today), text };
  }
  if (/\b(across|at|in) the gym\b|\bwhole gym\b|\bwho'?s free\b|\bwho is free\b|\bwhich coach(es)? (is|are) free\b|\ball (the )?coaches\b|\bevery coach\b/.test(lower)) {
    return { intent: "gym-today", date: parseDay(lower, today), text };
  }

  // "Who's running low on credits?" / "Who's almost out of sessions?"
  if (/\b(low|running low|running out|almost out|nearly out)\b.*\b(credits?|sessions?)\b|\bwho needs (to )?(top up|topping up|a top-up|more credits)\b|\bfew credits\b/.test(lower)) {
    return { intent: "low-credits", text };
  }
  // "Who's next?" / "What's my next session?"
  if (/\bwho'?s next\b|\bwho is next\b|\b(my )?next (session|client|booking|appointment)\b|\bwho do i have next\b/.test(lower)) {
    return { intent: "next-up", text };
  }
  // "How is Alice doing?" / "How's Dan getting on?"
  const howIs = /\bhow(?: is|'s| has)\s+([a-z][a-z.'-]*(?:\s+[a-z][a-z.'-]*)?)\s+(?:doing|getting on|going|been doing|progressing|been)\b/.exec(lower);
  if (howIs && !/^(my|the|it|everyone|everything|today|business|the gym)$/.test(howIs[1])) {
    return { intent: "client", clientName: cleanName(howIs[1]), text };
  }
  // A coach's day on another date: "What's on tomorrow?" / "My schedule for Friday"
  if (/\bwhat'?s on\b|\bwhat is on\b|\bmy (schedule|day|sessions)\b|\bschedule for\b/.test(lower) && parseDay(lower, today) && !/\btoday\b/.test(lower)) {
    return { intent: "today", date: parseDay(lower, today), text };
  }

  // 1 — "What's my day look like?" / "What sessions do I have today?"
  if (
    /\b(what'?s my day|what does my day look like|how does my day look|what'?s on today|what sessions|my sessions today|today'?s sessions|what do i have today|show my day|what'?s my schedule)\b/.test(lower)
  ) {
    return { intent: "today", text };
  }

  // 3 — "Who hasn't paid this week?" (check before "book", it contains no booking verb)
  if (/\b(who hasn'?t paid|who hasn'?t paid this week|who owes|unpaid|who still owes|payments? (due|overdue|outstanding)|who hasn'?t paid yet)\b/.test(lower)) {
    return { intent: "unpaid", text };
  }

  // 5 — cancel / move. "Cancel Sarah's session" / "Move Sarah to Tuesday 6pm" / "Cancel my 6pm session"
  // extractClient() itself cuts the name at day/time/"to"/"for" keywords, so a
  // greedy (.+) tail is safe here; a lazy (.+?) with only optional groups
  // after it would stop after one character.
  if (/\b(cancel|delete|remove)\b/.test(lower)) {
    return {
      intent: "cancel",
      clientName: extractClient(lower, /\b(?:cancel|delete|remove)\s+(?:the\s+|my\s+)?(.+)/),
      date: parseDay(lower, today),
      time: parseTime(lower),
      text,
    };
  }
  if (/\b(move|reschedule|shift|change)\b/.test(lower)) {
    return {
      intent: "move",
      clientName: extractClient(lower, /\b(?:move|reschedule|shift)\s+(?:the\s+|my\s+)?(.+)/),
      date: parseDay(lower, today),
      time: parseTime(lower),
      text,
    };
  }

  // 2 — "Book Sarah for Tuesday 6pm" / "Book Alex tomorrow at 7am"
  if (/\b(book|schedule|add)\b/.test(lower)) {
    const clientName = extractClient(lower, /\b(?:book|schedule|add)\s+(?:a\s+session\s+for\s+)?(.+)/);
    const location = /\bat\s+([a-z][a-z0-9 ,.'-]+)$/.exec(lower)?.[1]?.trim();
    return {
      intent: "book",
      clientName,
      date: parseDay(lower, today),
      time: parseTime(lower),
      location: location && !/^(6|7|8|9|10|11|12)\b/.test(location) ? location : undefined,
      text,
    };
  }

  // 4 — "Show me Sarah" / "Check Alex" / "Look up Sarah Tan"
  if (/\b(show|check|look up|find|tell me about)\b/.test(lower)) {
    const clientName = extractClient(lower, /\b(?:show|check|look up|find)\s+(?:me\s+)?(.+)/);
    return { intent: "client", clientName, text };
  }

  return { intent: "unknown", text };
}

/** Human examples, used by the UI hint and the README. */
export const EXAMPLE_COMMANDS = [
  "What's my day look like?",
  "Book Sarah for Tuesday 6pm",
  "Who hasn't paid this week?",
  "Show me Sarah",
  "Cancel Sarah's session",
  "Move Sarah to Thursday 7pm",
];

/** Coach examples (shown in the coach's assistant). */
export const COACH_EXAMPLE_COMMANDS = [
  "What's my day look like?",
  "Who's next?",
  "How is Sarah doing?",
  "Book Sarah for Tuesday 6pm",
  "Move Sarah to Thursday 7pm",
  "Cancel Sarah's session",
  "Who hasn't paid this week?",
  "Who's running low on credits?",
  // Their own training (My training)
  "Start my workout",
  "Log my weight 72.5",
  "Show my progress",
];

/** Gym owner / admin examples (only the ones their gym role allows are shown). */
export const GYM_EXAMPLE_COMMANDS: { text: string; needs: "today" | "classes" | "performance" | "money" }[] = [
  { text: "What's on across the gym today?", needs: "today" },
  { text: "Who's free now?", needs: "today" },
  { text: "How full is tonight's HIIT?", needs: "classes" },
  { text: "Which classes are under half full this week?", needs: "classes" },
  { text: "How did the coaches do this month?", needs: "performance" },
  { text: "How much did we take this month?", needs: "money" },
];

/** Solo examples (people training on their own: no coach, no sessions, no credits). */
export const SOLO_EXAMPLE_COMMANDS = [
  "What's my workout today?",
  "Start my workout",
  "Finish my workout",
  "Show my progress",
  "Log my weight 72.5",
  "What did I do last workout?",
  "What's my plan today?",
];

/** Trainee-side examples — own data only. */
export const TRAINEE_EXAMPLE_COMMANDS = [
  "What's my workout today?",
  "How many credits do I have left?",
  "Book a session with my coach for Tuesday 6pm",
  "Start my workout",
  "Finish my workout",
  "Show my progress",
];
