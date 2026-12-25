/*
 * What the help chatbot knows. Every answer is written here, by us, so the bot never has to guess about CoachFlow: it is only ever
 * shown the few entries that match the question, and it can only link to the pages listed on those entries. Keep answers short and true.
 * If a feature changes, change its entry (and nothing else).
 */

export type Audience = "public" | "client" | "solo" | "coach" | "gym" | "owner";
export interface HelpLink {
  label: string;
  href: string;
}
export interface HelpEntry {
  id: string;
  title: string;
  /** Who it is for. Omitted = everyone. A coach also sees gym entries only if they have a gym role; the owner sees coach entries too. */
  aud?: Audience[];
  /** Words and phrases people use for it (lower case). The title counts too. */
  keys: string;
  answer: string;
  links?: HelpLink[];
}

export const SUPPORT_LINK: HelpLink = { label: "Contact support", href: "/support" };

export const HELP: HelpEntry[] = [
  /* ------------ Everyone ------------ */
  {
    id: "contact",
    title: "Contact a person / support / feedback",
    keys: "contact support help human person talk email report bug problem feedback suggestion idea complaint staff team reach",
    answer: "You can send our team a support question or feedback on the Support page. We usually reply within two working days, by email. Please never send a password or card number.",
    links: [SUPPORT_LINK],
  },
  {
    id: "signup",
    title: "Sign up / create an account",
    aud: ["public"],
    keys: "sign up signup register create account join new account get started start free trial",
    answer: "Tap Sign up and choose how you'll use CoachFlow: as a coach, as a gym, to train on your own, or as a client of a coach (you'll need their 6-digit coach code). Coaches and gyms start with a 30-day free trial. We email you a link to confirm your address.",
    links: [{ label: "Sign up", href: "/signup" }],
  },
  {
    id: "login",
    title: "Log in / sign in",
    aud: ["public"],
    keys: "log in login sign in signin cant log in cannot login username password incorrect deactivated locked out",
    answer: "Log in with your username (or coach email) and password. If it says the username or password is wrong, check for typos, or use Forgot your password to set a new one. If you ticked Stay signed in you stay signed in for 30 days on that device; otherwise you're signed out after 4 hours of no activity.",
    links: [{ label: "Log in", href: "/login" }, { label: "Forgot password", href: "/forgot" }],
  },
  {
    id: "forgot-password",
    title: "Forgot my password / reset it",
    keys: "forgot password reset password lost password cant remember password email link new password",
    answer: "On the log-in screen tap Forgot your password and we'll email you a link to choose a new one. If the email doesn't arrive, check your spam folder. If you're already signed in, you can change it in Settings.",
    links: [{ label: "Forgot password", href: "/forgot" }, { label: "Change my password", href: "/settings/password" }],
  },
  {
    id: "confirm-email",
    title: "I didn't get the confirmation email",
    keys: "confirmation email verify email didnt get email not received no email spam confirm address verification link expired",
    answer: "Check your spam or promotions folder first. If it isn't there, sign in and ask for a new confirmation email. Make sure the address you typed at sign-up is spelled correctly.",
    links: [{ label: "Log in", href: "/login" }, SUPPORT_LINK],
  },
  {
    id: "change-password",
    title: "Change my password",
    aud: ["client", "solo", "coach", "gym", "owner"],
    keys: "change password update password new password security",
    answer: "Go to Settings and choose the password page to set a new password. You'll need your current one.",
    links: [{ label: "Change password", href: "/settings/password" }],
  },
  {
    id: "delete-account",
    title: "Delete my account",
    keys: "delete account remove account close account erase data delete my data cancel account gdpr pdpa",
    answer: "You can delete your account and the data tied to it. The Delete account page explains exactly what's removed and how to do it. If you have a paid subscription, we cancel it as part of deleting your account.",
    links: [{ label: "How to delete my account", href: "/delete-account" }],
  },
  {
    id: "privacy",
    title: "Privacy and terms",
    keys: "privacy policy terms conditions data protection personal data legal what do you do with my information",
    answer: "Our Privacy Policy explains what we collect and why, and the Terms explain the rules for using CoachFlow.",
    links: [{ label: "Privacy Policy", href: "/privacy" }, { label: "Terms", href: "/terms" }],
  },
  {
    id: "offline",
    title: "No signal / offline",
    keys: "offline no signal no internet no wifi gym basement connection lost sync wont save",
    answer: "Open the app anyway: your plan and workout logging work without signal, and everything is sent when you're back online. If you've installed CoachFlow on your phone it opens even faster offline.",
  },
  {
    id: "install-app",
    title: "Install the app on my phone",
    aud: ["client", "solo", "coach", "gym", "owner"],
    keys: "install app add to home screen phone icon download app store play store pwa full screen",
    answer: "You can add CoachFlow to your home screen so it opens full-screen like a normal app. In Settings > Help there's an Install the app button, and it walks you through it on iPhone and Android.",
    links: [{ label: "Install the app", href: "/settings/help" }],
  },
  {
    id: "tour",
    title: "Guided tour",
    aud: ["client", "solo", "coach", "gym", "owner"],
    keys: "tour guide walkthrough tutorial learn how to use show me around onboarding",
    answer: "You can watch the guided tour again, or just the part you want, from Settings > Help.",
    links: [{ label: "Guided tour", href: "/settings/help" }],
  },
  {
    id: "notifications",
    title: "Notifications and reminders",
    aud: ["client", "solo", "coach", "gym", "owner"],
    keys: "notifications notification reminders push alerts bell quiet hours turn off turn on emails messages",
    answer: "Your notifications are listed under the bell. To choose what you're told about, and when (including quiet hours), open Settings > Notifications.",
    links: [{ label: "Notification settings", href: "/settings/notifications" }, { label: "My notifications", href: "/notifications" }],
  },
  {
    id: "appearance",
    title: "Dark / light theme",
    keys: "theme dark mode light mode colour color black white navy appearance look",
    answer: "CoachFlow has three themes: black, white and navy. Change it from the theme button on the log-in screen, or in Settings > Appearance when you're signed in. It follows your account to other devices.",
    links: [{ label: "Appearance", href: "/settings/appearance" }],
  },
  {
    id: "profile",
    title: "Edit my profile, name, email or phone number",
    aud: ["client", "solo", "coach", "gym", "owner"],
    keys: "profile name phone photo units kg lb metric imperial date of birth edit details email change email change my email update email new email address change phone number",
    answer: "Your name, contact details and units (metric or imperial) are in Settings > Profile.",
    links: [{ label: "My profile", href: "/settings/profile" }],
  },
  {
    id: "refunds",
    title: "Refunds and charges",
    keys: "refund refunds money back charged charge charges overcharged wrong charge dispute chargeback cancel payment get my money back",
    answer: "CoachFlow plans aren't refunded for the current billing period: you can cancel any time and keep access until the end of the period you paid for. If you were charged twice or by mistake, send us a support message with your username and we'll fix it. Video consults have their own rules: report the consult and we decide any refund. For sessions or packages you bought from your coach, ask your coach, as they set those payments.",
    links: [SUPPORT_LINK],
  },
  {
    id: "paid-not-unlocked",
    title: "I paid but it hasn't unlocked",
    keys: "paid but not unlocked payment went through not working charged still locked subscription not active paid but cant access stripe checkout double charged charged twice",
    answer: "Give it a minute and refresh the page, since confirmation from Stripe can take a moment. Please don't pay a second time. If it still hasn't switched on, send us a support message with your username and the email on the receipt, and we'll fix it.",
    links: [SUPPORT_LINK],
  },

  /* ------------ Clients with a coach ------------ */
  {
    id: "client-home",
    title: "Home: what's next",
    aud: ["client"],
    keys: "home dashboard next session upcoming overview where start",
    answer: "Home shows your next session, your goal, and what to do today.",
    links: [{ label: "Home", href: "/home" }],
  },
  {
    id: "client-book",
    title: "Book a session",
    aud: ["client"],
    keys: "book booking session appointment reserve slot schedule class join class cancel session reschedule move",
    answer: "Open Book to see your coach's free times and tap one to request it. Your coach confirms the request. To cancel or move a session, open it from the same page.",
    links: [{ label: "Book a session", href: "/book" }],
  },
  {
    id: "client-workout",
    title: "Log a workout",
    aud: ["client"],
    keys: "log workout record workout sets reps weight start workout exercise past workout history timer rest",
    answer: "Open Workout to start a session from the plan your coach set, or log one of your own. You can log a past workout too, and set your own rest timer.",
    links: [{ label: "Workout", href: "/workout" }],
  },
  {
    id: "client-progress",
    title: "See my progress",
    aud: ["client", "solo"],
    keys: "progress charts strength volume body measurements weight photos before after records pr personal best",
    answer: "Progress shows your strength and volume over time, body measurements, personal records, and check-in photos you can compare side by side.",
    links: [{ label: "Progress", href: "/progress" }],
  },
  {
    id: "client-nutrition",
    title: "Food and calorie tracking",
    aud: ["client", "solo"],
    keys: "nutrition food calories diary macros protein meal log food eat diet tracking",
    answer: "Nutrition lets you log meals and see calories and macros. Only you and your coach can see your diary. It isn't available on accounts for under-18s.",
    links: [{ label: "Nutrition", href: "/nutrition" }],
  },
  {
    id: "client-messages",
    title: "Message my coach",
    aud: ["client"],
    keys: "message chat coach talk write send message coach contact my coach reply",
    answer: "Open Messages to chat with your coach.",
    links: [{ label: "Messages", href: "/messages" }],
  },
  {
    id: "client-credits",
    title: "Session credits and paying my coach",
    aud: ["client"],
    keys: "credits session credits pay coach payment packages buy sessions balance invoice paynow receipt refund owe",
    answer: "Your coach sets your session packages and how you pay. Open Pay to see what you can buy and your payment history. Questions about price or refunds are for your coach to answer.",
    links: [{ label: "Pay", href: "/pay" }],
  },
  {
    id: "client-forms",
    title: "Forms my coach sent me",
    aud: ["client"],
    keys: "form intake questionnaire before we meet health form parq assessment fill form coach sent",
    answer: "If your coach sent you a form (like a health questionnaire), it appears under Forms. Fill it in before your first session.",
    links: [{ label: "My forms", href: "/intake" }],
  },
  {
    id: "my-coach",
    title: "Change or leave my coach / enter a coach code",
    aud: ["client", "solo"],
    keys: "coach code enter code hired a coach link coach change coach leave coach join coach connect coach accept find coach",
    answer: "To train with a coach, enter their 6-digit coach code in your Profile; they then accept you. If you'd like to change coach, ask your coach or contact us.",
    links: [{ label: "Profile", href: "/settings/profile" }, { label: "My coach", href: "/settings/my-coach" }],
  },

  /* ------------ Training on your own ------------ */
  {
    id: "solo-home",
    title: "Home (training on my own)",
    aud: ["solo"],
    keys: "home dashboard today what next customise customize home hide sections reorder edit home layout",
    answer: "Home shows what's next for you. You can hide or reorder the sections you don't want from the Customise option on Home.",
    links: [{ label: "Home", href: "/home" }],
  },
  {
    id: "ai-trainer",
    title: "AI trainer plans and prices",
    keys: "ai trainer ai plan weekly plan program price cost subscription s$30 assistant buy upgrade subscribe how much",
    answer: "The AI trainer builds you a weekly plan and adjusts it as you train. It costs S$30 a month and includes the AI assistant (ask the voice assistant in your own words). You can cancel any time from the plan page.",
    links: [{ label: "AI trainer", href: "/ai-trainer" }],
  },
  {
    id: "solo-consult",
    title: "Talk to a coach by video (consult)",
    keys: "consult video call coach talk book coach online session s$50 one off advice call",
    answer: "A consult is a one-hour video call with a CoachFlow trainer, S$50, for people training on their own. When you book, your card is held, not charged; you are charged when a trainer accepts, and the first trainer to accept takes it. If nobody accepts within 30 minutes the hold is released. Afterwards you get a written summary with next steps.",
    links: [{ label: "Consults", href: "/consult" }],
  },
  {
    id: "voice-assistant",
    title: "Flow, the voice and help assistant",
    keys: "voice assistant flow speak microphone mic talk command hands free say log weight whats my day hey flow wake word listening chat bubble",
    answer: "Flow is the voice and help assistant. On a phone tap the round mic and say it (hold for the typed chat); on a computer open the chat bubble and tap the mic. It answers how-to questions and runs commands like who's next or book a client (read back, then tap Confirm). Hey Flow (ear icon in the chat) listens only while CoachFlow is open, in Chrome. Basic commands are free. To ask in your own words: solo users get it with the S$30 a month AI trainer plan; for coaches and gyms it is an add-on at S$10 a month each.",
    links: [{ label: "Home", href: "/home" }],
  },

  /* ------------ Coaches ------------ */
  {
    id: "coach-dashboard",
    title: "Coach dashboard",
    aud: ["coach"],
    keys: "dashboard home trainer overview today sessions pending requests active clients where start",
    answer: "Your dashboard shows today's sessions, the next 7 days, pending requests and who needs attention, plus your coach code.",
    links: [{ label: "Dashboard", href: "/trainer" }],
  },
  {
    id: "coach-code",
    title: "My coach code",
    aud: ["coach"],
    keys: "coach code client code give client invite client share code accept client request join",
    answer: "Your 6-digit coach code is on your dashboard. Give it to a client: they type it when they sign up or in their Profile, and you accept them.",
    links: [{ label: "Dashboard", href: "/trainer" }],
  },
  {
    id: "coach-clients",
    title: "Add or import clients",
    aud: ["coach"],
    keys: "add client new client import clients csv spreadsheet client list roster invite client details forms intake",
    answer: "Open Clients to add a client (with the forms you want them to fill in), or import a list of clients you already have.",
    links: [{ label: "Clients", href: "/clients" }],
  },
  {
    id: "coach-schedule",
    title: "Schedule, availability and bookings",
    aud: ["coach"],
    keys: "schedule calendar availability bookings book client class group class slots sessions times gyms travel buffer google maps",
    answer: "Schedule has your calendar, group classes, your availability and booking requests. Use Book client to book someone in yourself.",
    links: [{ label: "Schedule", href: "/schedule" }],
  },
  {
    id: "coach-workouts",
    title: "Workouts and programs for clients",
    aud: ["coach"],
    keys: "workout program routine plan template log workout for client assign program build program exercise library import notes",
    answer: "Use Workout to log or plan sessions, Programs to build multi-week plans, and Exercises for the library. You can also import workouts from your own notes.",
    links: [{ label: "Workout", href: "/workout" }, { label: "Programs", href: "/programs" }, { label: "Exercises", href: "/exercises" }],
  },
  {
    id: "coach-billing",
    title: "My CoachFlow subscription and price",
    keys: "subscription billing price cost trial free trial how much monthly pay paywall paused stripe card invoice cancel manage subscription clients tier",
    answer: "Coaches get a 30-day free trial, then pay a monthly price that depends on how many active clients you have, starting at S$15 a month. You change your card or cancel from Settings through Stripe. If a trial or subscription ends, the app pauses but nothing is deleted: everything returns when you subscribe.",
    links: [{ label: "Settings", href: "/settings" }],
  },
  {
    id: "coach-payments",
    title: "Get paid by clients",
    aud: ["coach"],
    keys: "payments get paid clients stripe paynow packages credits manual record refund receipts connect",
    answer: "Set up how clients pay you (card payments, PayNow or manual records) and your session packages in Settings > Payments.",
    links: [{ label: "Payments", href: "/settings/payments" }],
  },
  {
    id: "coach-public-page",
    title: "My public coach page and consults",
    aud: ["coach"],
    keys: "public page profile page coach page link share profile consults video consult solo users find coach bio",
    answer: "You can publish a public page about you that people can find, and offer video consults to people training on their own. Set it up in Settings > Public page.",
    links: [{ label: "Public page", href: "/settings/public-page" }, { label: "Consults", href: "/consult" }],
  },
  {
    id: "coach-referrals",
    title: "Refer a coach, earn a free month",
    aud: ["coach"],
    keys: "referral refer invite coach free month reward discount friend",
    answer: "When a coach you invited pays for their first month, you earn a free month. Your invite link is in Settings > Referrals.",
    links: [{ label: "Referrals", href: "/settings/referrals" }],
  },
  {
    id: "coach-ai-review",
    title: "Monthly AI review (10% off)",
    aud: ["coach"],
    keys: "ai review monthly review discount 10% off review profiles ai quality",
    answer: "Each month you can review a few AI-made plans. Finishing the review earns a discount on your subscription.",
    links: [{ label: "AI review", href: "/settings/ai-review" }],
  },
  {
    id: "my-training",
    title: "Track my own workouts (coach)",
    aud: ["coach", "gym", "owner"],
    keys: "my training own workouts track my own coach own workout personal training goal streak nutrition body",
    answer: "My training is your own private workouts, progress and nutrition, separate from your clients. Nobody else can see them.",
    links: [{ label: "My training", href: "/my-training" }],
  },
  {
    id: "business",
    title: "Business: earnings and reports",
    aud: ["coach"],
    keys: "business earnings income revenue report pdf money sessions month totals",
    answer: "Business shows your income and sessions, and you can export a report.",
    links: [{ label: "Business", href: "/business" }],
  },
  {
    id: "autopilot",
    title: "Autopilot: automatic reminders and follow-ups",
    aud: ["coach"],
    keys: "autopilot automation automatic reminders follow up nudge message clients quiet rules",
    answer: "Autopilot sends reminders and follow-ups to clients for you, based on rules you choose.",
    links: [{ label: "Autopilot", href: "/autopilot" }],
  },

  /* ------------ Gyms ------------ */
  {
    id: "gym-portal",
    title: "The gym portal",
    aud: ["gym", "owner"],
    keys: "gym portal gym admin team roles coaches schedule hours branches classes gym settings staff invite coach code",
    answer: "The gym portal is where you manage your gym: the team and their roles, the master schedule and hours, branches, classes, and your gym's billing. What you can see depends on your role.",
    links: [{ label: "Gym portal", href: "/gym-admin" }],
  },
  {
    id: "gym-billing",
    title: "Gym plan and price",
    keys: "gym plan gym price gym billing gym subscription s$100 flat price free month custom price large gym paused renew card",
    answer: "A gym gets a free first month, then pays one flat S$100 a month that covers every coach (up to 10 coaches). Larger gyms agree a price with us. The gym owner subscribes and manages the card in the Billing tab of the gym portal.",
    links: [{ label: "Gym billing", href: "/gym-admin" }],
  },

  /* ------------ Platform owner ------------ */
  {
    id: "admin",
    title: "Admin: users, support, AI usage",
    aud: ["owner"],
    keys: "admin administrator users list add user support inbox messages ai usage reviews consults",
    answer: "Admin has everyone on CoachFlow, the support inbox (messages from the Support page, which you can answer by email), consults, AI usage and AI reviews.",
    links: [{ label: "Admin", href: "/admin" }],
  },
];

/** Starter questions shown in the chat, by who is asking. */
export const SUGGESTIONS: Record<Audience, string[]> = {
  public: ["How do I sign up?", "I forgot my password", "I didn't get my confirmation email", "How do I contact a person?"],
  client: ["How do I book a session?", "How do I log a workout?", "How do I message my coach?", "I forgot my password"],
  solo: ["How much is the AI trainer?", "How do I log a workout?", "How do I enter a coach code?", "How do I delete my account?"],
  coach: ["How do I add a client?", "What does CoachFlow cost?", "Where is my coach code?", "How do I get paid by clients?"],
  gym: ["How do I invite a coach to my gym?", "What does the gym plan cost?", "Where is the gym portal?", "I paid but it hasn't unlocked"],
  owner: ["Where is the support inbox?", "How do I add a user?", "Where is AI usage?", "How do I contact a person?"],
};

/* ---------------- Finding the right entries ---------------- */
const STOP = new Set(["the", "a", "an", "to", "do", "i", "my", "me", "how", "can", "is", "it", "of", "on", "in", "and", "or", "for", "what", "where", "when", "does", "you", "your", "are", "be", "with", "this", "that", "so", "get", "want", "need", "please", "there", "we", "us", "am", "at", "if", "not", "dont", "cant"]);
/** Everyday words that show up in any question ("today", "month", "times"): they never count as a match on their own. */
const GENERIC = new Set(["today", "month", "week", "time", "day", "year", "now", "new", "one", "way", "thing", "good", "best", "make", "use", "see", "go", "want", "like", "look", "work", "weather", "much", "many", "lot", "next", "first", "last", "tell"]);
const SYNONYMS: Record<string, string[]> = {
  pay: ["payment", "paid", "price", "cost", "billing"],
  cost: ["price", "pay", "billing", "cheap", "expensive", "how much"],
  price: ["cost", "pay", "billing"],
  cancel: ["delete", "remove", "stop"],
  login: ["log in", "sign in", "signin"],
  password: ["forgot", "reset"],
  workout: ["log", "exercise", "session"],
  book: ["booking", "appointment", "schedule"],
};

/** Lower-case words of a question, without little filler words and with simple plurals folded. */
export function tokens(q: string): string[] {
  return (q.toLowerCase().match(/[a-z0-9$%]+/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

/** Which entries a person with these roles may be shown. */
export function allowedFor(entry: HelpEntry, auds: Audience[]): boolean {
  if (!entry.aud || entry.aud.length === 0) return true;
  return entry.aud.some((a) => auds.includes(a));
}

/** The best matches for a question, most relevant first. Entries with no overlap are left out. */
export function searchHelp(question: string, auds: Audience[], limit = 5): { entry: HelpEntry; score: number }[] {
  const qs = tokens(question).filter((w) => !GENERIC.has(w));
  if (qs.length === 0) return [];
  const expanded = new Set(qs);
  for (const w of qs) for (const s of SYNONYMS[w] ?? []) for (const t of tokens(s)) expanded.add(t);
  const phrase = question.toLowerCase();
  const out: { entry: HelpEntry; score: number }[] = [];
  for (const entry of HELP) {
    if (!allowedFor(entry, auds)) continue;
    const keySet = new Set(tokens(entry.keys));
    const titleSet = new Set(tokens(entry.title));
    let score = 0;
    for (const w of qs) {
      if (titleSet.has(w)) score += 3;
      if (keySet.has(w)) score += 2;
    }
    for (const w of expanded) if (!qs.includes(w)) {
      if (titleSet.has(w)) score += 1;
      if (keySet.has(w)) score += 0.5;
    }
    // Two keywords side by side that appear together in the question are a strong hint ("forgot password", "coach code").
    const kw = entry.keys.split(" ");
    for (let i = 0; i + 1 < kw.length; i++) if (!STOP.has(kw[i]) && !STOP.has(kw[i + 1]) && phrase.includes(`${kw[i]} ${kw[i + 1]}`)) score += 2;
    if (score > 0) out.push({ entry, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Pages a visitor who isn't signed in can open. Everything else sends them to the log-in screen, so it is never offered to them. */
export const PUBLIC_PATHS = ["/signup", "/login", "/forgot", "/support", "/delete-account", "/privacy", "/terms"];

/** The links on a note that this kind of person can actually open. */
export function linksFor(entry: HelpEntry, auds: Audience[]): HelpLink[] {
  const visitor = auds.includes("public");
  return (entry.links ?? []).filter((l) => !visitor || PUBLIC_PATHS.includes(l.href.split("?")[0]));
}

/** Every address the bot may ever link to for these roles (links on notes they're allowed to see, that they can open). */
export function allowedLinks(auds: Audience[]): Map<string, HelpLink> {
  const m = new Map<string, HelpLink>();
  for (const e of HELP) if (allowedFor(e, auds)) for (const l of linksFor(e, auds)) m.set(l.href, l);
  m.set(SUPPORT_LINK.href, SUPPORT_LINK);
  return m;
}
