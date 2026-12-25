"use client";

import { ArrowDown, ArrowUp, Check, Lock, RotateCcw } from "lucide-react";
import { buildNav, navKind } from "@/components/nav";
import { hasPortalAccess } from "@/lib/gymPerms";
import { useViewer } from "@/lib/hooks";
import { defaultTabs, homeHref, MAX_TABS, resolveTabs } from "@/lib/navTabs";
import { savePrefs } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * Settings > Appearance > Bottom tabs: which four pages sit in the phone's bottom bar after Home / Dashboard (which always stays first),
 * and in what order. Saved to the account straight away, so it follows the person to their other phones. Everything else is under
 * "All pages" in the phone's top bar.
 */
export function BottomTabsEditor() {
  const { user, isTrainer, isPersonal, isMinor } = useViewer();
  if (!user) return null;
  const who = { isTrainer, isPersonal, isMinor, isOwner: !!user.isOwner, gymAccess: hasPortalAccess(user.gym) };
  const nav = buildNav(who);
  const kind = navKind(who);
  const home = homeHref(isTrainer);
  const all = nav.map((n) => n.href);
  const tabs = resolveTabs(all, kind, user.prefs?.tabs);
  const isDefault = tabs.join() === defaultTabs(all, kind).join();
  const item = (href: string) => nav.find((n) => n.href === href)!;
  const save = (next: string[]) => savePrefs({ tabs: next });
  const toggle = (href: string) => (tabs.includes(href) ? save(tabs.filter((h) => h !== href)) : tabs.length < MAX_TABS && save([...tabs, href]));
  const move = (href: string, by: -1 | 1) => {
    const i = tabs.indexOf(href);
    const j = i + by;
    if (i < 0 || j < 0 || j >= tabs.length) return;
    const next = tabs.slice();
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };

  return (
    <div className="space-y-3">
      {/* What the bar looks like */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface" aria-label="Preview of your bottom bar">
        <div className="flex">
          {[home, ...tabs].map((h, i) => (
            <div key={h} className={cn("flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold", i === 0 ? "text-accent" : "text-muted")}>
              <span className="[&_svg]:h-5 [&_svg]:w-5">{item(h)?.icon}</span>
              {item(h)?.label}
            </div>
          ))}
          {Array.from({ length: MAX_TABS - tabs.length }, (_, i) => (
            <div key={`empty-${i}`} className="flex min-h-[56px] flex-1 items-center justify-center text-[10px] text-muted/60">Empty</div>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted">
        {item(home)?.label} always stays first. Pick up to {MAX_TABS} more ({tabs.length} of {MAX_TABS} chosen). Everything else is one tap away under <b>All pages</b>, the grid button at the top right of your phone screen.
      </p>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        <li className="flex items-center gap-3 bg-field/50 p-3">
          <span className="text-accent [&_svg]:h-5 [&_svg]:w-5">{item(home)?.icon}</span>
          <span className="flex-1 text-sm font-semibold">{item(home)?.label}</span>
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Lock size={12} /> Always first
          </span>
        </li>
        {nav
          .filter((n) => n.href !== home)
          .map((n) => {
            const on = tabs.includes(n.href);
            const pos = tabs.indexOf(n.href);
            const full = !on && tabs.length >= MAX_TABS;
            return (
              <li key={n.href} className="flex items-center gap-3 p-3">
                <span className={cn("[&_svg]:h-5 [&_svg]:w-5", on ? "text-accent" : "text-muted")}>{n.icon}</span>
                <span className="min-w-0 flex-1 text-sm font-semibold">
                  {n.label}
                  {on && <span className="ml-2 text-xs font-normal text-muted">Tab {pos + 2}</span>}
                </span>
                {on && (
                  <>
                    <button type="button" onClick={() => move(n.href, -1)} disabled={pos === 0} aria-label={`Move ${n.label} left`} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-field disabled:opacity-30">
                      <ArrowUp size={16} />
                    </button>
                    <button type="button" onClick={() => move(n.href, 1)} disabled={pos === tabs.length - 1} aria-label={`Move ${n.label} right`} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-field disabled:opacity-30">
                      <ArrowDown size={16} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  aria-label={`${n.label} in my bottom bar`}
                  disabled={full}
                  title={full ? `You have ${MAX_TABS} tabs. Remove one first.` : undefined}
                  onClick={() => toggle(n.href)}
                  className={cn("flex h-9 w-9 items-center justify-center rounded-lg border", on ? "border-accent bg-accent text-on-accent" : "border-line bg-field text-transparent", full && "opacity-40")}
                >
                  <Check size={16} />
                </button>
              </li>
            );
          })}
      </ul>
      {!isDefault && (
        <button type="button" onClick={() => save([])} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-accent">
          <RotateCcw size={14} /> Reset to the default tabs
        </button>
      )}
    </div>
  );
}
