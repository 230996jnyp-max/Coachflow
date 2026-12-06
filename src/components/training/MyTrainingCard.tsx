"use client";

import { ChevronRight, Minus, Plus, Target } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Card, SectionTitle } from "@/components/ui";
import { useViewer } from "@/lib/hooks";
import { doneWorkouts, weeklyBuckets, weekStreak } from "@/lib/stats";
import { savePrefs, useNow } from "@/lib/store";
import { cn } from "@/lib/utils";

export const DEFAULT_WEEKLY_GOAL = 3;

/**
 * A coach's, owner's or gym admin's own training this week: workouts against their own goal, and their week streak. Only their own
 * workouts count (never a client's), and only they see it. On the dashboard it is a short card that opens My training; on My
 * training itself the goal can be changed.
 */
export function MyTrainingCard({ compact = false }: { compact?: boolean }) {
  const { db, user, exMap } = useViewer();
  const now = useNow(60_000);
  const mine = useMemo(() => (user ? doneWorkouts(db.workouts, user.id) : []), [db.workouts, user]);
  if (!user) return null;
  const target = user.prefs?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL;
  const week = weeklyBuckets(mine, exMap, 1, now)[0];
  const done = week?.workouts ?? 0;
  const streak = weekStreak(mine, now);
  const setTarget = (n: number) => savePrefs({ weeklyGoal: Math.min(14, Math.max(1, n)) });

  const body = (
    <Card className={cn("space-y-3 p-4", compact && "hover:border-accent/50")}>
      <div className="flex items-center gap-3">
        <Target size={20} className="shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-bold">
            {done} <span className="text-base font-semibold text-muted">of {target} workouts</span>
          </div>
          <div className="text-xs text-muted">{done >= target ? "Goal reached. Nice work!" : `${target - done} to go this week`}</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold tabular-nums">{streak} 🔥</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Week streak</div>
        </div>
        {compact && <ChevronRight size={18} className="shrink-0 text-muted" />}
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: Math.min(target, 14) }).map((_, i) => (
          <div key={i} className={cn("h-2 flex-1 rounded-full", i < done ? "bg-accent" : "bg-line")} />
        ))}
      </div>
      {!compact && (
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-sm text-muted">My weekly goal</span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Fewer workouts a week" disabled={target <= 1} onClick={() => setTarget(target - 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-field text-muted transition-colors hover:text-ink active:scale-95 disabled:opacity-40">
              <Minus size={14} />
            </button>
            <span className="w-24 text-center text-sm font-semibold tabular-nums">{target} a week</span>
            <button type="button" aria-label="More workouts a week" disabled={target >= 14} onClick={() => setTarget(target + 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-field text-muted transition-colors hover:text-ink active:scale-95 disabled:opacity-40">
              <Plus size={14} />
            </button>
          </div>
        </div>
      )}
    </Card>
  );

  return compact ? (
    <section>
      <SectionTitle action={<Link href="/my-training" className="text-xs font-semibold text-accent">My training →</Link>}>My training this week</SectionTitle>
      <Link href="/my-training" className="block">
        {body}
      </Link>
    </section>
  ) : (
    body
  );
}
