"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui";
import { cn, fmtHoursMinutes, parseDurationInput } from "@/lib/utils";

export const DURATION_MIN = 1;
export const DURATION_MAX = 1440;
export const DURATION_ERROR = "Enter a length like 1h 30m, 1:30 or 90 (minutes), from 1 minute to 24 hours.";

const valid = (n: number | undefined): n is number => n !== undefined && n >= DURATION_MIN && n <= DURATION_MAX;

/**
 * A workout length box for the Past Workout form. Type hours and minutes ("1h 30m", "1:30") or plain minutes ("90"); it is shown back
 * as hours and minutes ("1h 30m"). The value is whole minutes. − and + nudge it by a minute. An empty box means no length yet.
 */
export function DurationInput({ minutes, onChange, onError, label, placeholder }: { minutes: number | undefined; onChange: (m: number | undefined) => void; onError: (msg: string | null) => void; label: string; placeholder?: string }) {
  const show = (m: number | undefined) => (m ? fmtHoursMinutes(m) : "");
  const [text, setText] = useState(show(minutes));
  const [seen, setSeen] = useState(minutes);
  if (minutes !== seen) {
    // Changed from outside (the − / + buttons, a reload): show it, unless it is just what was typed.
    setSeen(minutes);
    if (parseDurationInput(text) !== minutes) setText(show(minutes));
  }
  const commit = (m: number | undefined) => {
    setSeen(m);
    onChange(m);
  };
  const btn = "flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-field text-muted transition-colors hover:text-ink active:scale-95 disabled:opacity-40";

  return (
    <div className="flex items-stretch gap-1">
      <Input
        aria-label={label}
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() === "") {
            onError(null);
            commit(undefined);
            return;
          }
          const n = parseDurationInput(e.target.value);
          if (valid(n)) {
            onError(null);
            commit(n);
          } else onError(DURATION_ERROR);
        }}
        onBlur={() => {
          // A good value is tidied into hours and minutes; a bad one goes back to the last good value.
          const n = parseDurationInput(text);
          setText(text.trim() !== "" && valid(n) ? show(n) : show(minutes));
          onError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const next = Math.min(DURATION_MAX, Math.max(DURATION_MIN, (minutes ?? 0) + (e.key === "ArrowUp" ? 1 : -1)));
            onError(null);
            commit(next);
          }
        }}
        className={cn("order-2 min-w-0 flex-1 px-1 text-center font-semibold tabular-nums")}
      />
      <button type="button" tabIndex={-1} aria-label={`Decrease ${label}`} disabled={minutes !== undefined && minutes <= DURATION_MIN} onClick={() => { onError(null); commit(minutes === undefined ? DURATION_MIN : Math.max(DURATION_MIN, minutes - 1)); }} className={cn(btn, "order-1")}>
        <Minus size={14} />
      </button>
      <button type="button" tabIndex={-1} aria-label={`Increase ${label}`} disabled={minutes !== undefined && minutes >= DURATION_MAX} onClick={() => { onError(null); commit(minutes === undefined ? 1 : Math.min(DURATION_MAX, minutes + 1)); }} className={cn(btn, "order-3")}>
        <Plus size={14} />
      </button>
    </div>
  );
}
