"use client";

import { format } from "date-fns";
import { ChevronRight, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import type { AiPlanView } from "@/lib/aiPlan";
import { useViewer } from "@/lib/hooks";
import type { TrainerView } from "@/lib/server/aiTrainer";
import { api, saveTemplate, startWorkout, useNow } from "@/lib/store";

type Loaded = { trainer: TrainerView; access: AiPlanView } | "error" | null;

/**
 * "Today's workout" on the home screen of someone who trains on their own: the workout in progress, then today's workout from the
 * AI trainer's plan for this week, or an empty state that says what to do next (set up, build the week, or choose the plan). Someone
 * under 18 has no AI trainer, so they get the empty state and no request is made.
 */
export function SoloToday() {
  const { db, user } = useViewer();
  const router = useRouter();
  const now = useNow(60_000);
  const [data, setData] = useState<Loaded>(null);
  const noAi = !user || user.isMinor;

  useEffect(() => {
    if (noAi) return;
    let live = true;
    void (async () => {
      const r = await api<{ trainer: TrainerView; plan: AiPlanView }>("/api/ai-trainer");
      if (live) setData(r.ok && r.data ? { trainer: r.data.trainer, access: r.data.plan } : "error");
    })();
    return () => {
      live = false;
    };
  }, [noAi]);

  if (!user) return null;
  const active = db.workouts.find((w) => w.status === "ACTIVE" && w.clientId === user.id);

  const startEmpty = () => {
    const id = startWorkout({ clientId: user.id, loggedBy: "CLIENT", loggedById: user.id, title: "Workout " + format(new Date(), "d MMM") });
    router.push(`/workout/${id}`);
  };
  const emptyState = (title: string, hint: string, action?: ReactNode) => <EmptyState icon={<Sparkles size={28} />} title={title} hint={hint} action={action} />;
  const linkTo = (label: string) => (
    <Link href="/ai-trainer">
      <Button variant="secondary">{label}</Button>
    </Link>
  );

  let body: ReactNode;
  if (noAi) {
    body = emptyState("No workout planned", "Start a workout whenever you like.", <Button onClick={startEmpty}><Play size={16} /> Start an empty workout</Button>);
  } else if (data === null) {
    body = <div className="rounded-2xl border border-line p-4 text-sm text-muted">Loading today&apos;s workout…</div>;
  } else if (data === "error") {
    body = emptyState("Couldn't load your plan", "Check your connection and try again.", linkTo("Open the AI trainer"));
  } else if (data.access.enforced && !data.access.trainer) {
    body = emptyState("Your AI trainer plan starts here", `The AI trainer builds a workout plan for each week. It is S$${data.access.prices.TRAINER / 100} a month.`, linkTo("See the plans"));
  } else if (!data.trainer.ready) {
    body = emptyState("Set up your AI trainer", "Answer a few questions and your weekly plan appears here.", linkTo("Set up"));
  } else if (data.trainer.paused) {
    body = emptyState("Your plan is paused", "Open the AI trainer for what to do next.", linkTo("Open the AI trainer"));
  } else if (!data.trainer.plan || data.trainer.planIsOld) {
    body = emptyState("No plan for this week yet", "Build this week's plan and today's workout shows here.", linkTo("Build this week's plan"));
  } else {
    const plan = data.trainer.plan;
    const today = format(now, "EEE");
    const i = plan.days.findIndex((d) => d.suggestedDay === today);
    const order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const next = plan.days
      .map((d, idx) => ({ d, idx }))
      .filter((x) => x.d.suggestedDay && order.indexOf(x.d.suggestedDay) > order.indexOf(today))
      .sort((a, b) => order.indexOf(a.d.suggestedDay!) - order.indexOf(b.d.suggestedDay!))[0];
    const show = i >= 0 ? { d: plan.days[i], idx: i, label: "Today" } : next ? { d: next.d, idx: next.idx, label: `Next: ${next.d.suggestedDay}` } : null;
    const start = (idx: number) => {
      const t = plan.templates[idx];
      if (!t) return;
      if (!db.templates.some((x) => x.id === t.id)) saveTemplate(t);
      const id = startWorkout({ clientId: user.id, loggedBy: "CLIENT", loggedById: user.id, title: t.name, templateId: t.id });
      router.push(`/workout/${id}`);
    };
    if (!show) body = emptyState("Nothing planned for the rest of this week", `Your plan has ${plan.days.length} workout${plan.days.length === 1 ? "" : "s"} this week.`, linkTo("See the plan"));
    else {
      const done = !!plan.templates[show.idx] && db.workouts.some((w) => w.templateId === plan.templates[show.idx].id && w.status === "DONE");
      body = (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-accent">{show.label}</div>
              <div className="mt-0.5 font-semibold">{show.d.name}</div>
              <div className="text-xs text-muted">
                {show.d.focus} · {show.d.exercises.length} exercise{show.d.exercises.length === 1 ? "" : "s"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {done && <Badge className="border-success/30 bg-success/15 text-success">Done</Badge>}
              <Button size="sm" variant={done ? "secondary" : "primary"} onClick={() => start(show.idx)}>
                <Play size={14} /> {done ? "Again" : "Start"}
              </Button>
            </div>
          </div>
          <Link href="/ai-trainer" className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
            See the whole week <ChevronRight size={14} />
          </Link>
        </Card>
      );
    }
  }

  return (
    <section>
      <SectionTitle>Today&apos;s workout</SectionTitle>
      <div className="space-y-3">
        {active && (
          <Link href={`/workout/${active.id}`} className="block">
            <Card className="flex items-center justify-between gap-3 border-accent/40 bg-accent-dim p-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-accent">In progress</div>
                <div className="font-bold">{active.title}</div>
              </div>
              <span className="flex items-center gap-1 text-sm font-semibold text-accent">
                Resume <ChevronRight size={16} />
              </span>
            </Card>
          </Link>
        )}
        {body}
      </div>
    </section>
  );
}
