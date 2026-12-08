/*
 * The phone's bottom tab bar: Home (or Dashboard for a coach) always comes first, then up to four pages the person chose
 * (prefs.tabs, Settings > Appearance > Bottom tabs). Everything else is under "All pages". Pure: no React, so it is unit-tested.
 */

/** Tabs a person can choose, after the fixed Home / Dashboard tab (5 in the bar in all). */
export const MAX_TABS = 4;

/** What fills the bar until someone chooses (the bar as it was before tabs could be chosen). */
const DEFAULTS: Record<"coach" | "client" | "solo", string[]> = {
  coach: ["/clients", "/schedule", "/workout", "/messages"],
  client: ["/workout", "/book", "/messages", "/progress"],
  solo: ["/workout", "/ai-trainer", "/progress", "/nutrition"],
};

export const homeHref = (isTrainer: boolean) => (isTrainer ? "/trainer" : "/home");

/** A tab href as stored in prefs: a top-level page like "/clients". */
export const isTabHref = (v: unknown): v is string => typeof v === "string" && /^\/[a-z][a-z-]{1,30}$/.test(v);

/**
 * The tabs after Home, in order. `available` is every page in this person's menu (so a tab for a page they can no longer open, like the
 * gym portal after leaving a gym, just drops out). With no choice saved, the defaults for their kind of account are used, topped up
 * from the menu order when one of them isn't available (an under-18 has no AI trainer or Nutrition, for example).
 */
export function resolveTabs(available: string[], kind: "coach" | "client" | "solo", chosen?: string[] | null): string[] {
  const home = homeHref(kind === "coach");
  const can = new Set(available.filter((h) => h !== home));
  const pick = (list: string[]) => [...new Set(list.filter((h) => can.has(h)))];
  if (chosen && chosen.length) return pick(chosen).slice(0, MAX_TABS);
  const out = pick(DEFAULTS[kind]);
  for (const h of available) if (out.length < MAX_TABS && can.has(h) && !out.includes(h)) out.push(h);
  return out.slice(0, MAX_TABS);
}

/** The defaults for this kind of account (for "Reset to default"). */
export const defaultTabs = (available: string[], kind: "coach" | "client" | "solo") => resolveTabs(available, kind, null);

/** Cleans a saved choice: real tab hrefs, no repeats, at most four, Home never (it's always there). */
export function cleanTabs(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return [...new Set(v.filter(isTabHref).filter((h) => h !== "/home" && h !== "/trainer"))].slice(0, MAX_TABS);
}
