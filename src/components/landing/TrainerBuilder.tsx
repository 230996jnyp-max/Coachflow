"use client";

import { ArrowRight, HeartPulse, Mic, PauseCircle, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AI_PRICE } from "./audiences";
import { EASE, Reveal, Sample, SectionHead, SPRING, SpotCard } from "./ui";

type Goal = "strength" | "muscle" | "fat" | "fitness";
type Kit = "body" | "home" | "gym";

const GOALS: { id: Goal; label: string }[] = [
  { id: "strength", label: "Get stronger" },
  { id: "muscle", label: "Build muscle" },
  { id: "fat", label: "Lose fat" },
  { id: "fitness", label: "Get fitter" },
];
const KITS: { id: Kit; label: string }[] = [
  { id: "body", label: "No equipment" },
  { id: "home", label: "At home" },
  { id: "gym", label: "Full gym" },
];
const DAYS = [2, 3, 4, 5];
const WEEKDAYS: Record<number, string[]> = { 2: ["Tue", "Fri"], 3: ["Mon", "Wed", "Fri"], 4: ["Mon", "Tue", "Thu", "Fri"], 5: ["Mon", "Tue", "Wed", "Fri", "Sat"] };

/** Movement patterns by equipment. A gentle plan swaps the barbell and jumping options for easier ones. */
const MOVES: Record<Kit, Record<"squat" | "hinge" | "push" | "pull" | "core" | "cond", string>> = {
  body: { squat: "Bodyweight squat", hinge: "Glute bridge", push: "Push-up", pull: "Table row", core: "Plank", cond: "Brisk walk intervals" },
  home: { squat: "Goblet squat", hinge: "Dumbbell RDL", push: "Dumbbell floor press", pull: "Band row", core: "Dead bug", cond: "Kettlebell swings" },
  gym: { squat: "Back squat", hinge: "Romanian deadlift", push: "Bench press", pull: "Lat pulldown", core: "Cable crunch", cond: "Rower intervals" },
};
const GENTLE: Partial<Record<string, string>> = { "Back squat": "Leg press", "Romanian deadlift": "Hip thrust machine", "Kettlebell swings": "Step-ups", "Rower intervals": "Easy bike, 15 min" };

const SHAPES: Record<number, { name: string; moves: (keyof (typeof MOVES)["gym"])[] }[]> = {
  2: [
    { name: "Full body A", moves: ["squat", "push", "pull", "core"] },
    { name: "Full body B", moves: ["hinge", "push", "pull", "cond"] },
  ],
  3: [
    { name: "Lower body", moves: ["squat", "hinge", "core"] },
    { name: "Upper body", moves: ["push", "pull", "core"] },
    { name: "Full body + conditioning", moves: ["hinge", "push", "cond"] },
  ],
  4: [
    { name: "Upper body", moves: ["push", "pull", "core"] },
    { name: "Lower body", moves: ["squat", "hinge", "core"] },
    { name: "Upper body", moves: ["pull", "push", "cond"] },
    { name: "Lower body", moves: ["hinge", "squat", "cond"] },
  ],
  5: [
    { name: "Push", moves: ["push", "core"] },
    { name: "Pull", moves: ["pull", "core"] },
    { name: "Legs", moves: ["squat", "hinge"] },
    { name: "Upper body", moves: ["push", "pull"] },
    { name: "Conditioning", moves: ["cond", "core"] },
  ],
};
const DOSE: Record<Goal, string> = { strength: "4 × 5", muscle: "3 × 10", fat: "3 × 12", fitness: "3 × 10" };

function buildWeek(goal: Goal, days: number, kit: Kit, gentle: boolean) {
  return SHAPES[days].map((s, i) => ({
    day: WEEKDAYS[days][i],
    name: s.name,
    items: s.moves.map((m) => {
      let name = MOVES[kit][m];
      if (gentle) name = GENTLE[name] ?? name;
      const dose = m === "cond" ? (gentle ? "15 min easy" : goal === "fat" || goal === "fitness" ? "20 min" : "10 min") : m === "core" ? "3 × 30 s" : gentle ? "2 × 10, easy" : DOSE[goal];
      return { name, dose };
    }),
  }));
}

const SAFETY = [
  { icon: <HeartPulse size={16} />, head: "A health check first", body: "Any “yes” means a gentle plan, built only once you say a doctor has cleared you." },
  { icon: <TrendingUp size={16} />, head: "It learns from what you log", body: "Finish your week and the next one steps up. Miss sessions or report pain and it eases off." },
  { icon: <PauseCircle size={16} />, head: "Something hurts? It pauses", body: "One tap pauses your plan until you say it has been looked at." },
  { icon: <ShieldCheck size={16} />, head: "Checked by real coaches", body: "Coaches review sample AI plans every month, and their corrections become rules it must follow." },
  { icon: <Mic size={16} />, head: "Talk to it", body: "The AI assistant is included: say “start my workout” or ask about your progress." },
];

/** The solo spotlight: build a sample week with the AI trainer's own choices, then the safety rules behind it. */
export function TrainerBuilder() {
  const [goal, setGoal] = useState<Goal>("strength");
  const [days, setDays] = useState(3);
  const [kit, setKit] = useState<Kit>("gym");
  const [gentle, setGentle] = useState(false);
  const week = useMemo(() => buildWeek(goal, days, kit, gentle), [goal, days, kit, gentle]);
  const key = `${goal}-${days}-${kit}-${gentle}`;

  return (
    <section className="lp-section" id="spotlight" aria-labelledby="lp-ai">
      <div className="lp-wrap">
        <SectionHead
          id="lp-ai"
          eyebrow="Meet your AI trainer"
          title="A plan made for you. Rebuilt every week."
          sub={`Pick what you'd tell it and watch a sample week appear. The real AI trainer also reads your health check, injuries and experience. ${AI_PRICE} a month, cancel any time.`}
        />
        <div className="lp-builder">
          <SpotCard className="lp-builder-in">
            <Picker label="Your goal">
              {GOALS.map((g) => (
                <Chip key={g.id} on={goal === g.id} onClick={() => setGoal(g.id)} group="goal">
                  {g.label}
                </Chip>
              ))}
            </Picker>
            <Picker label="Days you can train">
              {DAYS.map((d) => (
                <Chip key={d} on={days === d} onClick={() => setDays(d)} group="days">
                  {d} days
                </Chip>
              ))}
            </Picker>
            <Picker label="What you have">
              {KITS.map((k) => (
                <Chip key={k.id} on={kit === k.id} onClick={() => setKit(k.id)} group="kit">
                  {k.label}
                </Chip>
              ))}
            </Picker>
            <label className="lp-toggle">
              <input type="checkbox" checked={gentle} onChange={(e) => setGentle(e.target.checked)} />
              <span aria-hidden className="lp-toggle-ui" />
              <span>
                I answered “yes” to a health question
                <small>See how the plan turns gentle</small>
              </span>
            </label>
            <Link href="/signup?role=personal" className="lp-btn lp-btn-primary" style={{ marginTop: 8 }}>
              Start free, add the AI trainer <ArrowRight size={16} aria-hidden />
            </Link>
          </SpotCard>

          <SpotCard className="lp-builder-out" aria-live="polite">
            <Sample />
            <div className="lp-ui-title">
              <div>
                <b>Your week</b>
                <span style={{ display: "block" }}>
                  {GOALS.find((g) => g.id === goal)?.label} · {days} days · {KITS.find((k) => k.id === kit)?.label.toLowerCase()}
                </span>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={String(gentle)} className={`lp-chip ${gentle ? "lp-chip-warn" : "lp-chip-accent"}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={SPRING}>
                  {gentle ? (
                    "Gentle plan · after a doctor's OK"
                  ) : (
                    <>
                      <Sparkles size={12} aria-hidden /> Built by AI
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="lp-week">
                {week.map((d, i) => (
                  <motion.div key={i} className="lp-day" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: EASE, delay: 0.05 * i }}>
                    <div className="lp-day-head">
                      <span className="lp-chip">{d.day}</span>
                      <b>{d.name}</b>
                    </div>
                    <ul>
                      {d.items.map((it, k) => (
                        <li key={k}>
                          <span>{it.name}</span>
                          <span className="lp-dim">{it.dose}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          </SpotCard>
        </div>

        <div className="lp-safety">
          {SAFETY.map((s, i) => (
            <Reveal key={s.head} delay={i * 0.05}>
              <SpotCard className="lp-safety-card">
                <span className="lp-safety-icon" aria-hidden>
                  {s.icon}
                </span>
                <b>{s.head}</b>
                <small>{s.body}</small>
              </SpotCard>
            </Reveal>
          ))}
        </div>
        <p className="lp-foot-note" style={{ textAlign: "center", marginTop: 20 }}>
          The AI trainer gives general fitness suggestions. It isn&apos;t medical advice and doesn&apos;t replace a doctor or a coach. For adults only.
        </p>
      </div>
    </section>
  );
}

function Picker({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ marginBottom: 18 }}>
      <div style={{ color: "var(--lp-muted)", fontSize: 13, marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children, group }: { on: boolean; onClick: () => void; children: React.ReactNode; group: string }) {
  return (
    <button type="button" className="lp-mini" aria-pressed={on} onClick={onClick} style={{ position: "relative" }}>
      {on && <motion.span layoutId={`lp-chip-${group}`} className="lp-chip-on" transition={SPRING} />}
      <span style={{ position: "relative" }}>{children}</span>
    </button>
  );
}
