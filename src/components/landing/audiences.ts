/*
 * The four versions of the landing page: someone training on their own, a coach's client, a coach, and a gym. Copy only; the screens
 * and widgets each version shows are picked in the section components. Every claim here is something the app does today, and every
 * price comes from the billing rules so it can't drift from what is charged.
 */
import { AI_PLAN_CENTS } from "@/lib/aiPlan";
import { TIERS, TRIAL_DAYS } from "@/lib/billing";
import { GYM_PRICE_CENTS, GYM_SMALL_MAX_COACHES } from "@/lib/gymBilling";
import { CORE_SPORTS } from "@/lib/sports";

export type Aud = "solo" | "client" | "coach" | "gym";
export const AUDS: Aud[] = ["solo", "client", "coach", "gym"];
export const isAud = (v: unknown): v is Aud => typeof v === "string" && (AUDS as string[]).includes(v);

const money = (cents: number) => `S$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
export const AI_PRICE = money(AI_PLAN_CENTS.TRAINER);
export const COACH_FROM = money(TIERS[0].cents);
export const GYM_PRICE = money(GYM_PRICE_CENTS);

export type PreviewTab = "plan" | "log" | "prs" | "schedule" | "book" | "team" | "hours" | "classes";

export interface AudCopy {
  /** The switcher label. */
  tab: string;
  badge: string;
  headline: string;
  lede: string;
  cta: { label: string; href: string };
  second: { label: string; href: string };
  micro: string;
  preview: { id: PreviewTab; label: string }[];
  steps: { head: string; body: string }[];
  stats: { n: number; prefix?: string; suffix?: string; label: string }[];
  faq: { q: string; a: string }[];
  final: { head: string; sub: string };
  /** For the "also for" cards at the bottom. */
  card: { title: string; body: string };
}

const SHARED_FAQ = {
  install: { q: "Do I install anything?", a: "No. It runs in your browser, and you can add it to your phone's home screen like an app." },
  data: { q: "Who can see my data?", a: "You, and the coach you accept. A coach never sees another coach's clients, and client profiles are encrypted." },
};

export const COPY: Record<Aud, AudCopy> = {
  solo: {
    tab: "I train on my own",
    badge: "✨ Your own AI trainer",
    headline: "Your own AI trainer. A new plan every week.",
    lede: "Tell it your goal, your health and the days you can train. It builds this week's workouts around you, then makes next week easier or harder from what you actually logged. Logging and tracking are free.",
    cta: { label: "Start training free", href: "/signup?role=personal" },
    second: { label: "Build a sample week", href: "#spotlight" },
    micro: `Free to log and track · AI trainer ${AI_PRICE} a month, cancel any time · No card to start`,
    preview: [
      { id: "plan", label: "This week's plan" },
      { id: "log", label: "Workout logger" },
      { id: "prs", label: "Progress & PRs" },
    ],
    steps: [
      { head: "Sign up free and pick your sports", body: "Log workouts, food and progress straight away. No card, nothing to install." },
      { head: "Answer the health check and set a goal", body: "Your goal, experience, the days you can train and the kit you have. Any health flag gets a gentle plan." },
      { head: "Train, log, and get next week's plan", body: "Finish your sessions and the next plan steps up. Miss some or feel pain and it eases off." },
    ],
    stats: [
      { n: 0, prefix: "S$", label: "To log workouts, food and progress" },
      { n: 1, label: "New AI plan every week" },
      { n: CORE_SPORTS.length, label: "Sports built in, plus any you add" },
      { n: AI_PLAN_CENTS.TRAINER / 100, prefix: "S$", label: "A month for the AI trainer, no lock-in" },
    ],
    faq: [
      { q: "Is the AI trainer medical advice?", a: "No. It gives general fitness suggestions and doesn't replace a doctor or a coach. It starts with a health check: if anything is flagged, you get a gentle plan, and only once you say a doctor has cleared you." },
      { q: "What if something hurts?", a: "Tap 'Something hurts' and your plan pauses until you say it has been looked at. Words like chest pain or dizziness tell you to see a doctor straight away." },
      { q: "Who checks what the AI suggests?", a: "Real coaches review sample AI plans every month. Their corrections become safety rules the AI trainer must follow, on top of filters that remove exercises that commonly aggravate the injuries you mention." },
      { q: "What does it cost?", a: `Logging workouts, food and progress is free. The AI trainer is ${AI_PRICE} a month and includes the AI assistant, so you can just say "start my workout". There is no free trial, and you can cancel any time.` },
      { q: "Can I add a coach later?", a: "Yes. Type their six-digit code and your history comes with you." },
      { q: "Is it for under-18s?", a: "Anyone 13 or over can log and track with a parent's or guardian's OK. The AI trainer and AI assistant are for adults only." },
      SHARED_FAQ.install,
    ],
    final: { head: "Ready for a plan that's made for you?", sub: `Free to log and track. The AI trainer is ${AI_PRICE} a month, cancel any time.` },
    card: { title: "Training on your own?", body: "An AI trainer that writes your plan every week, plus free logging and tracking." },
  },
  client: {
    tab: "I have a coach",
    badge: "✨ Your coach, in your pocket",
    headline: "Train with your coach, even between sessions.",
    lede: "Book your sessions, see the workouts your coach sets, log every set and watch your progress add up. Your coach's subscription covers you, so it's free.",
    cta: { label: "Join with your coach's code", href: "/signup?role=client" },
    second: { label: "See what you get", href: "#features" },
    micro: "Free for clients · Your coach gives you a six-digit code · No card needed",
    preview: [
      { id: "book", label: "Book a session" },
      { id: "log", label: "Today's workout" },
      { id: "prs", label: "Progress" },
    ],
    steps: [
      { head: "Get your coach's six-digit code", body: "Your coach shares it with you. Type it when you sign up and you're linked." },
      { head: "Fill in your coach's forms", body: "Your goals and a health check, once, so your first session starts with training, not paperwork." },
      { head: "Book, train and log", body: "Book open times, follow the workouts your coach sets, and see your progress build." },
    ],
    stats: [
      { n: 0, prefix: "S$", label: "What clients pay CoachFlow" },
      { n: 6, label: "Digits in your coach's code" },
      { n: CORE_SPORTS.length, label: "Sports you can log" },
      { n: 3, label: "Themes: Black, White and Navy" },
    ],
    faq: [
      { q: "Do I pay anything?", a: "No. Your coach's subscription covers you. Your coach sets their own session packages and prices for coaching." },
      { q: "How do I join my coach?", a: "Ask for their six-digit coach code and type it when you sign up. Your coach can also create your account for you." },
      { q: "Can I see how many sessions I have left?", a: "Yes. Your one-to-one sessions and group class credits are always on your home screen." },
      { q: "What if I want to change coach?", a: "Ask your coach, or contact us from the Support page and we'll help." },
      SHARED_FAQ.data,
      SHARED_FAQ.install,
    ],
    final: { head: "Got a code from your coach?", sub: "Join in a minute. It's free for clients." },
    card: { title: "Have a coach?", body: "Book sessions, follow their workouts and track your progress, free." },
  },
  coach: {
    tab: "I coach",
    badge: "✨ Built for personal trainers",
    headline: "Coach more. Chase less.",
    lede: "Clients, classes, bookings and payments in one place. Paste messy notes and get structured workouts, and see exactly what every client logs.",
    cta: { label: `Start ${TRIAL_DAYS} days free`, href: "/signup?role=coach" },
    second: { label: "Try the live demos", href: "#features" },
    micro: `${TRIAL_DAYS} days free · From ${COACH_FROM} a month · No card needed`,
    preview: [
      { id: "schedule", label: "Smart schedule" },
      { id: "log", label: "Workout logger" },
      { id: "prs", label: "Client PRs" },
    ],
    steps: [
      { head: "Sign up and pick the sports you coach", body: "Each sport gets its own drill library, and you can add any other sport with AI." },
      { head: "Share your six-digit code", body: "Clients type it once and they're linked to you. Or add them yourself, even from a spreadsheet." },
      { head: "Book, coach and get paid", body: "Sessions and classes, workouts and check-ins, packages and credits, all in one place." },
    ],
    stats: [
      { n: TRIAL_DAYS, label: "Days free, no card" },
      { n: TIERS[0].cents / 100, prefix: "S$", label: `A month for up to ${TIERS[0].upTo} clients` },
      { n: CORE_SPORTS.length, label: "Sports built in, plus any you add" },
      { n: 0, suffix: "%", label: "Cut of what your clients pay you" },
    ],
    faq: [
      { q: "What does it cost?", a: `${TRIAL_DAYS} days free with no card, then from ${COACH_FROM} a month depending on how many active clients you have. The Pricing section has the numbers.` },
      { q: "Can I run group classes?", a: "Yes. Group classes have spots, waitlists and attendance, next to one-to-one sessions, and clients can hold group class credits." },
      { q: "How do clients join me?", a: "They type your six-digit coach code when they sign up. You can also add clients yourself." },
      { q: "Can I bring my existing workouts and clients?", a: "Yes. Paste notes or a photo of your programmes and AI turns them into workouts, and you can import clients from a spreadsheet." },
      SHARED_FAQ.data,
      SHARED_FAQ.install,
    ],
    final: { head: "Ready to upgrade how you coach?", sub: `${TRIAL_DAYS} days free. No card needed.` },
    card: { title: "Coach clients?", body: "Bookings, workouts, credits and payments in one place." },
  },
  gym: {
    tab: "I run a gym",
    badge: "✨ For gyms and academies",
    headline: "Run your gym. Know your numbers.",
    lede: "Every coach, class and figure in one place. Coaches join with your gym code, you see one schedule for the whole team, and one flat price covers everyone.",
    cta: { label: "Set up your gym free", href: "/signup?role=gym" },
    second: { label: "See it in action", href: "#features" },
    micro: `${TRIAL_DAYS} days free to set up · ${GYM_PRICE} a month flat for up to ${GYM_SMALL_MAX_COACHES} coaches · No card needed`,
    preview: [
      { id: "team", label: "Team schedule" },
      { id: "hours", label: "Hours & payroll" },
      { id: "classes", label: "Class fill" },
    ],
    steps: [
      { head: "Create your gym", body: "Add your name, logo, locations and the sports you teach." },
      { head: "Share your gym code with your coaches", body: "They type it, you approve them, and their schedules come together in one place." },
      { head: "Run the schedule, see the numbers", body: "Classes, cover, hours for payroll, class fill and how each coach is doing." },
    ],
    stats: [
      { n: GYM_PRICE_CENTS / 100, prefix: "S$", label: "A month, flat" },
      { n: GYM_SMALL_MAX_COACHES, label: "Coaches covered by one price" },
      { n: TRIAL_DAYS, label: "Days free to set up" },
      { n: 0, prefix: "S$", label: "What your coaches pay" },
    ],
    faq: [
      { q: "Who pays, the gym or the coaches?", a: "The gym. One flat price covers every coach and your gym's admins, so coaches never pay their own subscription." },
      { q: "How do coaches join my gym?", a: "They type your six-digit gym code, and you approve them. A coach can belong to one gym at a time, and they keep their clients if they leave." },
      { q: "Can my staff see everything?", a: "Only what their role allows. You make roles (like Manager or Receptionist) and choose who can see the schedule, hours and payroll, or manage the team." },
      { q: "Can I read my coaches' client chats?", a: "No. Chats, notes and health forms stay between a coach and their client. You see the schedule (a client's first name only), hours and the numbers." },
      { q: `What if we have more than ${GYM_SMALL_MAX_COACHES} coaches?`, a: "Ask for a custom plan from your gym's billing page and we agree a price with you." },
      SHARED_FAQ.install,
    ],
    final: { head: "Ready to run your gym from one place?", sub: `${TRIAL_DAYS} days free to set up. No card needed.` },
    card: { title: "Run a gym?", body: "One schedule, hours for payroll and one flat price for the team." },
  },
};
