/*
 * What's new in CoachFlow, for people who already have an account. Newest first. Each entry says who it is for, and may point to a
 * page and/or a part of the guided tour ("Show me"). Pure: no React and no browser, so it is unit-tested.
 *
 * Adding a release: put new entries at the top with a new, never-reused id. Everyone they apply to gets the dot on "What's new" and
 * a one-time popup. Entries marked needsConsults stay hidden until video consults are switched on, and then count as new.
 */
import type { TourId, TourWho } from "./tourSteps";

export type NewsFor = "solo" | "client" | "coach" | "gym" | "owner";

export interface NewsEntry {
  /** Never reused: it is what "seen" remembers. Lower case, digits and dashes. */
  id: string;
  /** yyyy-MM-dd, Singapore time. */
  date: string;
  title: string;
  body: string;
  for: NewsFor[];
  /** A page to open ("Open"). */
  href?: string;
  hrefLabel?: string;
  /** The tour part that shows it, per audience ("Show me"). */
  tour?: Partial<Record<NewsFor, TourId>>;
  /** Hidden until video consults are switched on. */
  needsConsults?: boolean;
  /** Hidden from under-18s. */
  adultsOnly?: boolean;
  /** The one-time popup shows this entry's link as a button (for something worth doing straight away). */
  cta?: boolean;
}

export const NEWS: NewsEntry[] = [
  {
    id: "2026-12-08-bottom-tabs",
    date: "2026-12-08",
    title: "Choose your phone's bottom tabs",
    body: "On a phone, the bar at the bottom is now yours to arrange. Home (or Dashboard for coaches) always stays first; pick the other four, like Clients, Business or Consults, and their order. Everything else is under All pages, the grid button at the top right.",
    for: ["solo", "client", "coach"],
    href: "/settings/appearance#bottom-tabs",
    hrefLabel: "Choose my tabs",
    tour: { solo: "solo-new", client: "client-new", coach: "coach-new" },
    cta: true,
  },
  {
    id: "2026-12-08-train-yourself",
    date: "2026-12-08",
    title: "Train yourself from the Workout tab",
    body: "Your own workouts are now right on the Workout tab, under logging for a client: tap Start my workout. Your history, progress and food are still in My training, and it's all private to you.",
    for: ["coach"],
    href: "/workout",
    hrefLabel: "Open Workout",
    tour: { coach: "coach-new" },
  },
  {
    id: "2026-12-08-flow-compact",
    date: "2026-12-08",
    title: "A smaller Flow chat that's easy to close",
    body: "The Flow chat now opens as a smaller panel, so you can still see the page behind it. Close it by tapping outside it, pressing Esc, or swiping it down on a phone. And when the free commands can't do something, Flow says what can.",
    for: ["solo", "client", "coach"],
  },
  {
    id: "consults",
    date: "2026-12-07",
    title: "Video consults",
    body: "People training on their own can book a one-hour video call with a CoachFlow trainer for S$50. The card is held, not charged, until a trainer accepts, and there is a written summary with next steps afterwards. Coaches: turn consults on in Settings, Public page & consults, and you're paid S$35 of each one.",
    for: ["solo", "coach"],
    href: "/consult",
    hrefLabel: "Open consults",
    tour: { solo: "solo-new", coach: "coach-new" },
    needsConsults: true,
    adultsOnly: true,
  },
  {
    id: "2026-12-07-flow",
    date: "2026-12-07",
    title: "Flow: one assistant for help and voice",
    body: "The help chat and the voice assistant are now one assistant, Flow. On a phone, tap the round mic to talk (hold it for the typed chat); on a computer, open the chat and use its mic. Ask how-to questions, or say things like 'start my workout' or 'who's next?'. Bookings are read back and only happen when you tap Confirm. Hey Flow lets you talk hands-free while CoachFlow is open (Android and computers, adults only, off until you turn it on).",
    for: ["solo", "client", "coach"],
    tour: { solo: "solo-new", client: "client-new", coach: "coach-new" },
  },
  {
    id: "2026-12-07-ai-trainer-plan",
    date: "2026-12-07",
    title: "One simple AI plan",
    body: "The AI trainer is now the only plan: S$30 a month, with the AI assistant included, so you can ask Flow anything in your own words. If you already have an older plan, you keep it until you cancel, or you can switch to the AI trainer plan from the AI trainer page.",
    for: ["solo"],
    href: "/ai-trainer",
    hrefLabel: "Open the AI trainer",
    adultsOnly: true,
  },
  {
    id: "2026-12-07-gym-voice-price",
    date: "2026-12-07",
    title: "The voice assistant for the whole gym is now S$10",
    body: "Asking Flow in your own words costs S$10 a month for the whole gym (owner, admins and every coach), down from S$30. Gyms already subscribed keep their current price until they cancel.",
    for: ["gym"],
  },
  {
    id: "2026-12-06-voice-clearer",
    date: "2026-12-06",
    title: "Clearer voice recognition",
    body: "When you talk to CoachFlow, a short recording is now turned into words by a stronger speech model (Whisper), so names, numbers and gym words come through more accurately. The recording isn't kept. Under-18s keep using their browser's own recognition.",
    for: ["solo", "client", "coach"],
    adultsOnly: true,
  },
  {
    id: "2026-12-06-my-training",
    date: "2026-12-06",
    title: "My training: your own workouts",
    body: "Coaches, owners and gym admins can now log their own workouts, progress and food in My training, with a weekly goal and streak on the dashboard. It's private to you: never in client lists, your numbers or billing.",
    for: ["coach"],
    href: "/my-training",
    hrefLabel: "Open My training",
    tour: { coach: "coach-new" },
  },
  {
    id: "2026-12-06-home-editor",
    date: "2026-12-06",
    title: "Arrange your home screen",
    body: "Hide the home sections you don't use and put the rest in your own order, in Settings, Appearance, Home screen.",
    for: ["solo"],
    href: "/settings/appearance",
    hrefLabel: "Open Appearance",
    tour: { solo: "solo-new" },
  },
  {
    id: "2026-12-06-logging-fixes",
    date: "2026-12-06",
    title: "Logging, smoothed out",
    body: "Type your own rest time for a workout (like 1:45), enter durations in hours and minutes (1h 30m), past workouts can't be dated in the future by mistake, and the exercise filters scroll properly on a computer. Thanks to everyone who sent feedback.",
    for: ["solo", "client", "coach"],
    href: "/workout",
    hrefLabel: "Start a workout",
  },
  {
    id: "2026-12-06-support",
    date: "2026-12-06",
    title: "Support and feedback, in one place",
    body: "The Support page lets you ask for help or send feedback (with a screenshot if you like), and you get a reference by email. Flow can answer most how-to questions straight away.",
    for: ["solo", "client", "coach"],
    href: "/support",
    hrefLabel: "Open Support",
  },
  {
    id: "2026-12-06-terms",
    date: "2026-12-06",
    title: "Updated Terms of Use",
    body: "Our Terms of Use have been rewritten in plain language and cover everything CoachFlow now does, including the AI features and paid plans.",
    for: ["solo", "client", "coach"],
    href: "/terms",
    hrefLabel: "Read the Terms",
  },
  {
    id: "2026-11-29-exercise-clips",
    date: "2026-11-29",
    title: "Exercise demo clips",
    body: "70 gym exercises now have short demo clips, credited to the open wger project. Coaches can upload their own clips for any exercise.",
    for: ["solo", "client", "coach"],
    href: "/exercises",
    hrefLabel: "Browse exercises",
  },
  {
    id: "2026-11-29-delete-account",
    date: "2026-11-29",
    title: "Delete your account yourself",
    body: "You can now delete your account from Settings, Profile. It cancels any subscriptions and erases your data.",
    for: ["solo", "client", "coach"],
    href: "/settings/profile",
    hrefLabel: "Open Profile",
  },
  {
    id: "2026-11-23-ai-trainer",
    date: "2026-11-23",
    title: "Your AI trainer",
    body: "Answer a short health check, your goal and the days you can train, and the AI trainer writes this week's workouts, then adjusts next week from what you logged. Any health flag means a gentle plan, built only after a doctor's OK, and 'Something hurts' pauses it.",
    for: ["solo"],
    href: "/ai-trainer",
    hrefLabel: "Open the AI trainer",
    tour: { solo: "solo-new" },
    adultsOnly: true,
  },
  {
    id: "2026-11-23-autopilot",
    date: "2026-11-23",
    title: "Autopilot",
    body: "CoachFlow can send reminders and follow-ups to your clients for you, based on rules you choose, with smart replies ready when they message.",
    for: ["coach"],
    href: "/clients",
    hrefLabel: "Open Clients",
    tour: { coach: "coach-new" },
  },
  {
    id: "2026-11-23-payments",
    date: "2026-11-23",
    title: "Packages, payments and a late-cancel policy",
    body: "Sell session packages, record PayNow and cash payments, send pay links, and set a late-cancel and no-show policy. Clients and you both get a heads-up when they're down to their last session.",
    for: ["coach"],
    href: "/settings/payments",
    hrefLabel: "Open Payments",
  },
  {
    id: "2026-11-23-business",
    date: "2026-11-23",
    title: "Business dashboard, programs and your public page",
    body: "See revenue and retention on the Business page, build programs from templates or with the AI builder, share a public coach page, and earn rewards by inviting other coaches.",
    for: ["coach"],
    href: "/business",
    hrefLabel: "Open Business",
  },
  {
    id: "2026-11-23-gym-numbers",
    date: "2026-11-23",
    title: "Class fill and coach performance",
    body: "The gym portal now shows how full each class runs (with waitlist joins and no-shows) and how each coach is doing: attendance, client retention and activity. Numbers only, never private notes.",
    for: ["gym"],
    href: "/gym-admin",
    hrefLabel: "Open the gym portal",
  },
  {
    id: "2026-11-23-offline",
    date: "2026-11-23",
    title: "Log with no signal",
    body: "Open the app and log workouts, food and check-ins even with no signal in the gym. Everything sends when you're back online.",
    for: ["solo", "client", "coach"],
  },
  {
    id: "2026-11-23-notifications",
    date: "2026-11-23",
    title: "Phone notifications and badges",
    body: "Turn on notifications in Settings to hear about bookings, messages and reminders on your phone (on iPhone, add CoachFlow to your home screen first). New badges celebrate streaks and records.",
    for: ["solo", "client", "coach"],
    href: "/settings/notifications",
    hrefLabel: "Open Notifications",
  },
  {
    id: "2026-12-06-support-inbox",
    date: "2026-12-06",
    title: "Support inbox in Admin",
    body: "Support requests and feedback arrive in Admin, Support: filter them, mark them in progress or done, add a private note and reply by email.",
    for: ["owner"],
    href: "/admin",
    hrefLabel: "Open Admin",
  },
];

/** The audiences this person belongs to. */
export function audiencesOf(who: TourWho): NewsFor[] {
  const out: NewsFor[] = [];
  if (who.isTrainer) out.push("coach");
  else if (who.isPersonal) out.push("solo");
  else out.push("client");
  if (who.gymPerms && who.gymPerms.length) out.push("gym");
  if (who.isOwner) out.push("owner");
  return out;
}

/** The entries for this person, newest first: their audiences only, consults only once switched on, adult-only entries hidden from under-18s. */
export function newsFor(who: TourWho, list: NewsEntry[] = NEWS): NewsEntry[] {
  const auds = audiencesOf(who);
  return list
    .filter((e) => e.for.some((f) => auds.includes(f)))
    .filter((e) => !e.needsConsults || who.consults === true)
    .filter((e) => !e.adultsOnly || !who.isMinor)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** The tour part an entry plays for this person, if any. */
export function tourFor(e: NewsEntry, who: TourWho): TourId | null {
  for (const a of audiencesOf(who)) if (e.tour?.[a]) return e.tour[a]!;
  return null;
}

/**
 * Entries this person hasn't seen yet, for the dot and the popup. Only entries from the day their account was made onwards count
 * (`since`, yyyy-MM-dd): a brand-new account isn't greeted with old news (it gets the full tour instead). Consults count as new from
 * the day they are switched on, whatever their date, because until then nobody could see them.
 */
export function unseenNews(who: TourWho, seen: Iterable<string>, since = "", list: NewsEntry[] = NEWS): NewsEntry[] {
  const have = new Set(seen);
  return newsFor(who, list).filter((e) => !have.has(e.id) && (e.needsConsults || e.date >= since));
}
