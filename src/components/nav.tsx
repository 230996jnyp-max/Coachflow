"use client";

import { Apple, BarChart3, Building2, CalendarDays, Dumbbell, HeartPulse, Home, LayoutDashboard, LineChart, ListChecks, MessageCircle, Settings, ShieldCheck, Sparkles, UserRound, Users, Video } from "lucide-react";
import type { ReactNode } from "react";

/*
 * The app's menu: the sidebar on a computer, and the phone's bottom tabs plus "All pages". Shared by the app shell and the
 * Settings > Appearance tab picker so both always list the same pages. Which pages go in the phone bar is decided in lib/navTabs.ts.
 */

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

const TRAINER_NAV: NavItem[] = [
  { href: "/trainer", label: "Dashboard", icon: <LayoutDashboard size={22} /> },
  { href: "/clients", label: "Clients", icon: <Users size={22} /> },
  { href: "/schedule", label: "Schedule", icon: <CalendarDays size={22} /> },
  { href: "/workout", label: "Workout", icon: <Dumbbell size={22} /> },
  // The coach's own training (not their clients'). Also one tap away on the Workout tab ("Train yourself").
  { href: "/my-training", label: "My training", icon: <HeartPulse size={22} /> },
  { href: "/messages", label: "Messages", icon: <MessageCircle size={22} /> },
  { href: "/business", label: "Business", icon: <BarChart3 size={22} /> },
  { href: "/consult", label: "Consults", icon: <Video size={22} /> },
  { href: "/exercises", label: "Exercises", icon: <ListChecks size={22} /> },
  { href: "/settings", label: "Settings", icon: <Settings size={22} /> },
];

const CLIENT_NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: <Home size={22} /> },
  { href: "/workout", label: "Workout", icon: <Dumbbell size={22} /> },
  { href: "/progress", label: "Progress", icon: <LineChart size={22} /> },
  { href: "/nutrition", label: "Nutrition", icon: <Apple size={22} /> },
  { href: "/book", label: "Book", icon: <CalendarDays size={22} /> },
  { href: "/messages", label: "Messages", icon: <MessageCircle size={22} /> },
  { href: "/exercises", label: "Exercises", icon: <ListChecks size={22} /> },
  { href: "/settings", label: "Profile", icon: <UserRound size={22} /> },
];
/** Only for someone training on their own (no coach): the AI trainer. */
const AI_TRAINER_NAV: NavItem = { href: "/ai-trainer", label: "AI trainer", icon: <Sparkles size={22} /> };
/** Someone on their own can pay for an hour with a real trainer. */
const CONSULT_NAV: NavItem = { href: "/consult", label: "Consult a trainer", icon: <Video size={22} /> };
const ADMIN_NAV: NavItem = { href: "/admin", label: "Admin", icon: <ShieldCheck size={22} /> };
const GYM_NAV: NavItem = { href: "/gym-admin", label: "Gym", icon: <Building2 size={22} /> };

export interface NavWho {
  isTrainer: boolean;
  isPersonal: boolean;
  isMinor: boolean;
  isOwner: boolean;
  /** The person's gym role opens the gym portal. */
  gymAccess: boolean;
}

/** Every page in this person's menu, in order. */
export function buildNav(w: NavWho): NavItem[] {
  if (w.isTrainer) {
    const withGym = w.gymAccess ? [...TRAINER_NAV.slice(0, 4), GYM_NAV, ...TRAINER_NAV.slice(4)] : TRAINER_NAV;
    return w.isOwner ? [...withGym.slice(0, withGym.length - 2), ADMIN_NAV, ...withGym.slice(withGym.length - 2)] : withGym;
  }
  // Someone training on their own has no booking, credits or coach chat; under-18s have no calorie tracking.
  const base = CLIENT_NAV.filter((n) => !(w.isPersonal && (n.href === "/book" || n.href === "/messages")) && !(w.isMinor && n.href === "/nutrition"));
  // The AI trainer and consults sit after Workout for someone on their own (not for under-18s: no AI features or consults).
  return w.isPersonal && !w.isMinor ? [...base.slice(0, 2), AI_TRAINER_NAV, CONSULT_NAV, ...base.slice(2)] : base;
}

/** Which defaults the phone bar starts with. */
export const navKind = (w: Pick<NavWho, "isTrainer" | "isPersonal">): "coach" | "client" | "solo" => (w.isTrainer ? "coach" : w.isPersonal ? "solo" : "client");
