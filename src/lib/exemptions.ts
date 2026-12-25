/*
 * Payment exemptions the platform owner gives in Admin > Users (shared by the server and the admin screen). Each is per person or per
 * gym and per item, with an optional end date. The rules (what each item is, what happens to a paying subscription, and what happens
 * when it ends) are in lib/server/exemptions.ts.
 */
export type ExemptSubjectKind = "user" | "gym";
export type ExemptItem = "plan" | "voice" | "ai_trainer" | "app";
/** Who the subject is, for which items apply: a coach (incl. the owner), a gym, or someone training on their own. */
export type ExemptAudience = "coach" | "gym" | "solo";

export const EXEMPT_ITEMS: Record<ExemptAudience, ExemptItem[]> = {
  coach: ["plan", "voice"],
  gym: ["plan", "voice"],
  solo: ["app", "ai_trainer"],
};

export const EXEMPT_LABEL: Record<ExemptAudience, Partial<Record<ExemptItem, { name: string; detail: string }>>> = {
  coach: {
    plan: { name: "Coach subscription", detail: "Their monthly coach plan (priced by active clients)." },
    voice: { name: "Voice assistant add-on", detail: "The S$10 a month AI part of the voice assistant." },
  },
  gym: {
    plan: { name: "Gym plan", detail: "The gym's monthly plan (S$100, or its custom price)." },
    voice: { name: "Gym voice add-on", detail: "The S$10 a month AI voice assistant for everyone in the gym." },
  },
  solo: {
    app: { name: "App after the free month", detail: "Keeps the app open for them when their free month ends." },
    ai_trainer: { name: "AI trainer plan", detail: "The S$30 a month AI trainer, AI assistant included." },
  },
};

export const isExemptItem = (v: unknown): v is ExemptItem => v === "plan" || v === "voice" || v === "ai_trainer" || v === "app";

/** A date the owner picks (YYYY-MM-DD) as the moment it ends: the end of that day in Singapore. Null for no end; throws on nonsense. */
export function untilFromDay(day: unknown, now = new Date()): Date | null {
  if (day === null || day === undefined || day === "") return null;
  const m = typeof day === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
  if (!m) throw new Error("Pick the end date as a day, or leave it empty for no end.");
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) throw new Error("That end date doesn't exist.");
  const end = new Date(Date.UTC(y, mo - 1, d + 1) - 8 * 3_600_000); // midnight after that day, Singapore time
  if (end.getTime() <= now.getTime()) throw new Error("The end date has to be today or later.");
  if (end.getTime() > now.getTime() + 5 * 366 * 86_400_000) throw new Error("Pick an end date within the next five years, or leave it empty for no end.");
  return end;
}

/** The last free day of an exemption, in Singapore, as YYYY-MM-DD (the day the owner picked). */
export const dayOfUntil = (until: Date | string): string => new Date(new Date(until).getTime() + 8 * 3_600_000 - 1).toISOString().slice(0, 10);
