import type { GymPerm } from "./gymPerms";

/*
 * What the guided tours say and who gets which. The tour is made of sections; a person gets the sections that fit them, and can
 * replay any one from Settings. Pure: no React and no browser, so it is unit-tested.
 *
 *   basics   everyone: the main screens (differs for a coach, a client and someone training alone)
 *   clients  coaches:  adding and importing clients, the "Before we meet" forms, assessments, and making the app yours
 *   forms    clients:  their forms, and making the app yours
 *   gym      anyone with gym access: the gym portal, shown by the permissions they have. Starts the first time they open the Gym page
 *   admin    the platform owner: Users (coaches, gyms, solo users, clients) and AI usage. Starts the first time they open Admin
 *   solo-new / coach-new / client-new   the big features since mid-November (AI trainer, Flow, My training, Autopilot, consults once
 *            they are switched on). New accounts get them with the basics; existing accounts are offered them once ("What's new").
 */

export type TourId = "basics" | "clients" | "forms" | "gym" | "admin" | "solo-new" | "coach-new" | "client-new";

export interface TourStep {
  /** The page it belongs to. ":firstClient" stands for the first active client of the coach (such a step is skipped when there is none). */
  route: string;
  /** `data-tour="…"` names; the first one that is visible is highlighted. */
  targets: string[];
  title: string;
  text: string;
  /** Press the target when the step opens (a tab, for example) so the page shows what the step is about. */
  click?: boolean;
  /** Skipped unless the coach has at least one client to open. */
  needsClient?: boolean;
  /** Skipped unless the person has at least one of these gym permissions. */
  perms?: GymPerm[];
  /** Skipped until video consults are switched on in this deployment. */
  needsConsults?: boolean;
  /** Skipped for under-18s (the AI trainer and consults are for adults). */
  adultsOnly?: boolean;
  /** Only on a phone (the bottom tab bar only exists there). */
  phoneOnly?: boolean;
}

export interface TourSection {
  id: TourId;
  label: string;
  blurb: string;
  steps: TourStep[];
  /** Offered once to people who finished the tour before this existed ("What's new"). */
  whatsNew?: boolean;
  /** Starts by itself the first time the person opens a page under this path (once they have finished the basics). */
  autoOnVisit?: string;
}

export interface TourWho {
  isTrainer: boolean;
  isPersonal: boolean;
  isOwner: boolean;
  /** The person's gym permissions when they have gym access (an active gym and at least one permission), else null. */
  gymPerms: GymPerm[] | null;
  /** Under 18. */
  isMinor?: boolean;
  /** Video consults are switched on here (GET /api/features). Until then nothing about them is shown. */
  consults?: boolean;
}

/* ---------------- Basics ---------------- */
const COACH_BASICS: TourStep[] = [
  {
    route: "/schedule",
    targets: ["schedule-board"],
    title: "Your master schedule",
    text: "Manage your schedule, book 1-on-1 sessions and group classes, and mark attendance at the start and end of class. Credits settle automatically — Present takes one, a No-Show gives it back.",
  },
  {
    route: "/schedule",
    targets: ["book-client", "schedule-board"],
    title: "Gyms, Google Maps & travel buffers",
    text: "Pick a preset gym or search any Singapore address on Google Maps when you book. Back-to-back sessions at the same gym need no travel time, while different gyms automatically protect your transit time.",
  },
  {
    route: "/clients",
    targets: ["clients-list", "clients-search"],
    title: "Clients & credits",
    text: "Add clients, copy their login details in one tap, and manage both 1-on-1 and Group Class credits. Open a client to see their training score, attendance rate and full credit log.",
  },
  {
    route: "/clients",
    targets: ["clients-groups"],
    title: "Who needs you",
    text: "Tap a group to see who is behind their weekly target, has gone quiet, missed a session or is low on credits. A health form with yes answers also shows here. Nudge clients messages several people privately in one go.",
  },
  {
    route: "/trainer",
    targets: ["coach-code"],
    title: "Your coach code",
    text: "Share this 6-digit code with a client. They type it when they sign up (or in their Profile) and you accept them here with one tap. Requests show up on your dashboard and Clients page.",
  },
  {
    route: "/workout",
    targets: ["workout-start"],
    title: "Workout logger",
    text: "Log sets with automatic PR detection and previous-set references. For group classes, push one workout to everyone and follow every client live from the class page.",
  },
  {
    route: "/workout",
    targets: ["workout-import"],
    title: "Import from your notes",
    text: "Paste messy notes from Notepad or WhatsApp, or upload a PDF, Word, Excel file or photo. AI reads the exercises, sets and reps and turns them into reusable routines.",
  },
  {
    route: "/schedule",
    targets: ["bell"],
    title: "Notifications",
    text: "Partner-session requests, waitlist changes, class updates, workout comments, finished forms and new client requests land here. Open See all to find everything sorted into tabs, or approve a request in one tap.",
  },
];

const CLIENT_BASICS: TourStep[] = [
  {
    route: "/home",
    targets: ["home-credits"],
    title: "Your home base",
    text: "See your remaining 1-on-1 and group class credits and your next session at a glance. When your coach starts a group workout, a banner takes you straight into it.",
  },
  {
    route: "/book",
    targets: ["schedule-board", "book-tabs"],
    title: "Tap to book",
    text: "Tap any open slot to book a 1-on-1 session at your gym, or switch to Group classes to grab a spot before they fill up. The times you can pick already respect your coach's travel time.",
  },
  {
    route: "/workout",
    targets: ["workout-start"],
    title: "Log your workouts",
    text: "Log your solo workouts or follow your coach's group workout. The app shows your previous weights, starts your rest timer automatically, and celebrates new PRs.",
  },
  {
    route: "/progress",
    targets: ["progress-hub"],
    title: "See your progress",
    text: "Track strength curves, volume and body measurements. Add check-in photos to your Photo vault for side-by-side before-and-after comparisons.",
  },
  {
    route: "/messages",
    targets: ["nav-messages"],
    title: "Chat with your coach",
    text: "Message your coach about form checks, training questions or schedule changes — all in one place.",
  },
];

/** Someone training on their own: no coach, so nothing about booking, credits or chat. */
const PERSONAL_BASICS: TourStep[] = [
  {
    route: "/home",
    targets: ["home-goal"],
    title: "Your home base",
    text: "See this week's goal, your streak, your latest personal records and your starter routines at a glance. Change the goal's days in your profile any time.",
  },
  {
    route: "/workout",
    targets: ["workout-start"],
    title: "Log your workouts",
    text: "Start an empty workout or a routine. The app shows your previous weights, starts your rest timer automatically, suggests what to aim for today and celebrates new PRs.",
  },
  {
    route: "/workout",
    targets: ["workout-import"],
    title: "Bring in your plan",
    text: "Paste a plan from your notes or WhatsApp, or upload a file or photo, and turn it into a routine or a logged workout.",
  },
  {
    route: "/progress",
    targets: ["progress-hub"],
    title: "See your progress",
    text: "Track strength curves, volume and body measurements. Add check-in photos to your Photo vault for side-by-side before-and-after comparisons.",
  },
];

/* ---------------- What's new since mid-November ---------------- */
const SOLO_NEW: TourStep[] = [
  {
    route: "/home",
    targets: ["mobile-tabs"],
    phoneOnly: true,
    title: "Your tabs, your choice",
    text: "This bar is yours to arrange. Home always stays first; pick the other four (for example Workout, AI trainer or Progress) in Settings, Appearance, Bottom tabs. Everything else is under All pages, the grid button at the top right.",
  },
  {
    route: "/home",
    targets: ["nav-ai-trainer"],
    adultsOnly: true,
    title: "Your AI trainer",
    text: "Answer a short health check, your goal and the days you can train, and it writes this week's workouts. Next week gets a little harder or easier from what you actually logged, and 'Something hurts' pauses it. S$30 a month, with the AI assistant included.",
  },
  {
    route: "/home",
    targets: ["flow"],
    title: "Meet Flow, your assistant",
    text: "Tap the round mic and say 'start my workout' or 'log my weight 72.5', or open the chat on a computer. Ask how-to questions too. Turn on Hey Flow to talk hands-free while CoachFlow is open (Android and computers).",
  },
  {
    route: "/settings",
    targets: ["settings-appearance"],
    title: "Make your home screen yours",
    text: "Hide the sections you don't use and put the ones you do in your order: Settings, Appearance, Home screen.",
  },
  {
    route: "/home",
    targets: ["nav-consult"],
    needsConsults: true,
    adultsOnly: true,
    title: "Consult a trainer",
    text: "Book a one-hour video call with a CoachFlow trainer for S$50. Your card is held, not charged, until a trainer accepts, and you get a written summary with next steps afterwards.",
  },
];

const COACH_NEW: TourStep[] = [
  {
    route: "/trainer",
    targets: ["mobile-tabs"],
    phoneOnly: true,
    title: "Your tabs, your choice",
    text: "This bar is yours to arrange. Dashboard always stays first; pick the other four (for example Clients, Business or Consults) in Settings, Appearance, Bottom tabs. Everything else is under All pages, the grid button at the top right.",
  },
  {
    route: "/workout",
    targets: ["workout-self", "nav-my-training"],
    title: "Train yourself",
    text: "Log your own workouts right here on the Workout tab, under logging for a client. Your history, progress and food are in My training, with a weekly goal and streak on your dashboard. It's private to you: never in client lists, your numbers or billing.",
  },
  {
    route: "/trainer",
    targets: ["flow"],
    title: "Meet Flow, your assistant",
    text: "Ask 'who's next?', 'who's low on credits?' or 'book Sarah for Tuesday 6pm'. Bookings, moves and cancellations are read back and only happen when you tap Confirm. Asking in your own words is an add-on: S$10 a month, or included when your gym has it.",
  },
  {
    route: "/clients",
    targets: ["clients-autopilot"],
    title: "Autopilot",
    text: "Let CoachFlow send reminders and follow-ups to clients for you, based on rules you choose, with smart replies ready when they message.",
  },
  {
    route: "/trainer",
    targets: ["nav-consult"],
    needsConsults: true,
    title: "Video consults",
    text: "People training on their own can book a one-hour video consult. Accept a request to take it; you're paid S$35 of the S$50, 48 hours after the call. Turn consults on in Settings, Public page & consults.",
  },
];

const CLIENT_NEW: TourStep[] = [
  {
    route: "/home",
    targets: ["mobile-tabs"],
    phoneOnly: true,
    title: "Your tabs, your choice",
    text: "This bar is yours to arrange. Home always stays first; pick the other four (for example Book, Messages or Progress) in Settings, Appearance, Bottom tabs. Everything else is under All pages, the grid button at the top right.",
  },
  {
    route: "/home",
    targets: ["flow"],
    title: "Meet Flow, your assistant",
    text: "Tap the mic and say 'how many sessions do I have left?' or 'book with my coach on Tuesday at 6pm'. Bookings are read back and only happen when you tap Confirm. Ask how-to questions too.",
  },
];

/* ---------------- Clients, forms and assessments (coach) ---------------- */
const COACH_CLIENTS: TourStep[] = [
  {
    route: "/clients",
    targets: ["clients-add"],
    title: "Add a client, with the forms",
    text: "Add client makes the login in seconds. In the highlighted box you can preview the health questionnaire, health declaration and goals form exactly as your client will see them, then tick the box to send them with the login.",
  },
  {
    route: "/clients",
    targets: ["clients-import"],
    title: "Import your clients",
    text: "Paste a list, upload a spreadsheet, PDF or Word file, or snap a photo. You check everyone before anything is saved: new clients get logins, people you already have show old and new side by side, and anyone under 18 needs a guardian tick.",
  },
  {
    route: "/clients/:firstClient",
    targets: ["client-tab-intake"],
    click: true,
    needsClient: true,
    title: "Intake: forms and assessments",
    text: "Each client's Intake tab holds their forms (every version kept, yes answers flagged) and lets you give them a copy to read and acknowledge. It also runs a posture and fitness assessment: repeat it every 8 to 12 weeks and Compare shows what changed, including anything you noted under Others.",
  },
  {
    route: "/settings/coaching",
    targets: ["forms-preview"],
    title: "See the forms yourself",
    text: "Client forms lists all three forms. Preview shows each one the way your client sees it. You can click through, but nothing is saved or sent.",
  },
  {
    route: "/settings",
    targets: ["settings-list"],
    title: "Make CoachFlow yours",
    text: "Settings is in categories: Profile (photo and bio), Appearance (theme, accent colour, background, text size), Notifications (quiet hours) and Coaching (niche, gyms, booking rules). You can also hide or reorder what shows on your Home.",
  },
];

/* ---------------- Forms and settings (client) ---------------- */
const CLIENT_FORMS: TourStep[] = [
  {
    route: "/intake",
    targets: ["intake-forms"],
    title: "Before we meet",
    text: "Your coach may ask for a few short forms before your first session: a health questionnaire, a declaration and your goals. Your answers are private to you and your coach. Your coach gives you a copy of what was recorded and you tap “I have read this”.",
  },
  {
    route: "/settings",
    targets: ["settings-list"],
    title: "Make it yours",
    text: "Pick a theme, accent colour and background, set quiet hours for notifications and choose what shows on your Home.",
  },
];

/* ---------------- Gym portal ---------------- */
const gym = (tab: string, title: string, text: string, perms?: GymPerm[]): TourStep => ({ route: "/gym-admin", targets: [`gym-tab-${tab}`], click: true, title, text, ...(perms ? { perms } : {}) });
const GYM_STEPS: TourStep[] = [
  gym("overview", "Your gym at a glance", "Your gym code is here. Coaches enter it when they sign up (or in Settings, Coaching) and you approve each one. You also see coaches, this week's sessions, hours and cover."),
  gym("schedule", "Master schedule", "Every coach's sessions and classes in one week view. Filter by coach or hall, spot clashes (two coaches in the same place at the same time), create a class for any coach and arrange cover.", ["schedule.view"]),
  gym("hours", "Hours and payroll", "Completed sessions and classes per coach for any month or range, with optional hourly rates and a CSV download for payroll.", ["hours.view"]),
  gym("team", "Your team", "Approve coaches who join with your code, invite people by email and give each one a role. Coaches only see their own clients, and you never see client names or counts."),
  gym("roles", "Roles", "Make roles with exactly the permissions you want, like Manager or Receptionist, and give one to each person. The Owner role can't be changed.", ["roles.manage"]),
  gym("settings", "Gym settings", "Name, logo, theme, niches, halls and the defaults handed to coaches when they join. Apply to everyone now updates the whole team.", ["branding.manage", "coaches.manage"]),
  gym("activity", "Activity log", "Who linked, removed or moved whom, so you always know what changed and when.", ["activity.view"]),
];

/* ---------------- Platform owner ---------------- */
const admin = (tab: string, title: string, text: string): TourStep => ({ route: "/admin", targets: [`admin-tab-${tab}`], click: true, title, text });
const ADMIN_STEPS: TourStep[] = [
  admin("users", "Users", "Everyone in one list: coaches (open one to see their clients underneath), gyms, solo users and clients. Filter by type, search, add a user, and open anyone to reset a password, disable or delete. Only contact details are shown, never training data."),
  admin("ai", "AI usage", "How much AI is used today, this week and this month, by gym, by coach and by feature, so you can see what it costs before it surprises you."),
];

/* ---------------- Who gets what ---------------- */
/** The tour sections that fit this person, in the order they are played. */
export function sectionsFor(who: TourWho): TourSection[] {
  if (who.isTrainer) {
    const out: TourSection[] = [
      { id: "basics", label: "The basics", blurb: "Schedule, clients, workouts and notifications", steps: COACH_BASICS },
      { id: "clients", label: "Clients, forms and assessments", blurb: "Add and import clients, preview the forms, assessments, and making CoachFlow yours", steps: COACH_CLIENTS, whatsNew: true },
      { id: "coach-new", label: "New: My training, Flow and Autopilot", blurb: who.consults ? "Your own training, the voice assistant, Autopilot and video consults" : "Your own training, the voice assistant and Autopilot", steps: COACH_NEW, whatsNew: true },
    ];
    if (who.gymPerms && who.gymPerms.length) out.push({ id: "gym", label: "Gym portal", blurb: "Your gym's schedule, hours, team, roles and settings", steps: GYM_STEPS, autoOnVisit: "/gym-admin" });
    if (who.isOwner) out.push({ id: "admin", label: "Admin", blurb: "Users, gyms and AI usage", steps: ADMIN_STEPS, autoOnVisit: "/admin" });
    return out;
  }
  if (who.isPersonal) {
    const label = who.isMinor ? "New: Flow and your home screen" : "New: AI trainer and Flow";
    const blurb = who.isMinor ? "The voice assistant, and arranging your home screen" : who.consults ? "Your AI trainer, the voice assistant, your home screen and video consults" : "Your AI trainer, the voice assistant and your home screen";
    return [
      { id: "basics", label: "The basics", blurb: "Your home, workouts and progress", steps: PERSONAL_BASICS },
      { id: "solo-new", label, blurb, steps: SOLO_NEW, whatsNew: true },
    ];
  }
  return [
    { id: "basics", label: "The basics", blurb: "Home, booking, workouts, progress and chat", steps: CLIENT_BASICS },
    { id: "forms", label: "Your forms and settings", blurb: "The forms your coach asks for, and making the app yours", steps: CLIENT_FORMS, whatsNew: true },
    { id: "client-new", label: "New: Flow, your assistant", blurb: "Ask about your sessions and book by voice or text", steps: CLIENT_NEW, whatsNew: true },
  ];
}

export type PlayedStep = TourStep & { sectionId: TourId; sectionLabel: string };

export interface TourCtx {
  firstClientId: string | null;
  /** The screen is a phone (narrower than the md breakpoint). */
  phone?: boolean;
}

/** The steps to play for these sections, with the ones that don't apply to this person left out. */
export function stepsFor(ids: TourId[], who: TourWho, ctx: TourCtx): PlayedStep[] {
  const sections = sectionsFor(who);
  const out: PlayedStep[] = [];
  for (const id of ids) {
    const s = sections.find((x) => x.id === id);
    if (!s) continue;
    for (const st of s.steps) {
      if (st.needsClient && !ctx.firstClientId) continue;
      if (st.perms && !st.perms.some((p) => who.gymPerms?.includes(p))) continue;
      if (st.needsConsults && !who.consults) continue;
      if (st.adultsOnly && who.isMinor) continue;
      if (st.phoneOnly && !ctx.phone) continue;
      out.push({ ...st, sectionId: s.id, sectionLabel: s.label });
    }
  }
  return out;
}

/** The real page for a step ("/clients/:firstClient" becomes the first client's page). */
export const resolveRoute = (route: string, ctx: TourCtx): string => (ctx.firstClientId ? route.replace(":firstClient", ctx.firstClientId) : route);

/** What a brand-new account is shown straight after its first sign-in: the basics and the sections that go with them. The gym and Admin tours wait until those pages are opened. */
export const chainForNewAccount = (who: TourWho): TourId[] => sectionsFor(who).filter((s) => !s.autoOnVisit).map((s) => s.id);

/** Sections to offer once to someone who finished the tour before they existed. */
export function whatsNewFor(who: TourWho, seen: Iterable<string>, finishedBefore: boolean): TourSection[] {
  if (!finishedBefore) return [];
  const have = new Set(seen);
  return sectionsFor(who).filter((s) => s.whatsNew && !have.has(s.id));
}

/** The section that should start by itself because the person just opened this page (and has not seen it). */
export function autoSectionForPath(who: TourWho, seen: Iterable<string>, pathname: string): TourSection | null {
  const have = new Set(seen);
  return sectionsFor(who).find((s) => s.autoOnVisit && (pathname === s.autoOnVisit || pathname.startsWith(`${s.autoOnVisit}/`)) && !have.has(s.id)) ?? null;
}
