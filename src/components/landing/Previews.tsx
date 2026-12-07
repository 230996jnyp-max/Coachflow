"use client";

import { Check, Sparkles, Timer, Trophy } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { PreviewTab } from "./audiences";
import { EASE, SPRING } from "./ui";

type Pop = { pos: "tl" | "tr" | "bl" | "br"; icon: string; title: string; sub: string; tone?: "good" | "gold" | "warn" | "accent" };

/** The little cards that pop out of the hero window, two per tab. Samples, like the screens. */
export const POPS: Record<PreviewTab, Pop[]> = {
  plan: [
    { pos: "tr", icon: "✨", title: "Plan updated", sub: "A little more this week", tone: "accent" },
    { pos: "bl", icon: "✅", title: "Health check", sub: "Nothing flagged · normal plan", tone: "good" },
  ],
  log: [
    { pos: "tr", icon: "🏆", title: "New PR", sub: "Bench · est. 1RM 92.5 kg", tone: "gold" },
    { pos: "bl", icon: "⏱️", title: "Rest 1:30", sub: "Starts when you tick a set", tone: "accent" },
  ],
  prs: [
    { pos: "tr", icon: "📈", title: "+30.5 kg", sub: "Bench in 12 weeks", tone: "good" },
    { pos: "bl", icon: "🔥", title: "6-week streak", sub: "Keep it going", tone: "gold" },
  ],
  schedule: [
    { pos: "tr", icon: "🚗", title: "Travel time kept free", sub: "Sengkang → Tampines", tone: "warn" },
    { pos: "bl", icon: "📅", title: "New booking", sub: "Sarah · Tue 07:00", tone: "accent" },
  ],
  book: [
    { pos: "tr", icon: "📅", title: "Booked", sub: "Added to your calendar", tone: "good" },
    { pos: "bl", icon: "🎟️", title: "5 sessions left", sub: "3 class credits", tone: "accent" },
  ],
  team: [
    { pos: "tr", icon: "🙋", title: "Cover needed", sub: "Mobility · 09:00", tone: "warn" },
    { pos: "bl", icon: "👥", title: "4 coaches", sub: "One schedule", tone: "accent" },
  ],
  hours: [
    { pos: "tr", icon: "⬇️", title: "CSV ready", sub: "153 hours · November", tone: "good" },
    { pos: "bl", icon: "🕒", title: "Hours per coach", sub: "Sessions and classes", tone: "accent" },
  ],
  classes: [
    { pos: "tr", icon: "🔥", title: "HIIT 92% full", sub: "Tue 7:00", tone: "gold" },
    { pos: "bl", icon: "⏳", title: "23 waitlist joins", sub: "Last 30 days", tone: "accent" },
  ],
};

/** Sample screens for the hero window. Made-up people and numbers, laid out like the real app. */
export function Preview({ id }: { id: PreviewTab }) {
  switch (id) {
    case "plan":
      return <PlanPreview />;
    case "log":
      return <LogPreview />;
    case "prs":
      return <PrPreview />;
    case "schedule":
      return <SchedulePreview />;
    case "book":
      return <BookPreview />;
    case "team":
      return <TeamPreview />;
    case "hours":
      return <HoursPreview />;
    case "classes":
      return <ClassesPreview />;
  }
}

const two = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" } as const;

function Title({ head, sub, chip }: { head: string; sub?: string; chip?: React.ReactNode }) {
  return (
    <div className="lp-ui-title">
      <div>
        <b>{head}</b>
        {sub && <span style={{ display: "block" }}>{sub}</span>}
      </div>
      {chip}
    </div>
  );
}

function PlanPreview() {
  const days: [string, string, string, "done" | "today" | "next"][] = [
    ["Mon", "Lower body strength", "Squat, Romanian deadlift, lunges · 45 min", "done"],
    ["Wed", "Upper body + core", "Incline press, rows, plank · 45 min", "today"],
    ["Fri", "Full body conditioning", "Kettlebell circuit, intervals · 30 min", "next"],
  ];
  return (
    <div style={two}>
      <div>
        <Title
          head="This week · AI trainer"
          sub="Goal: build strength · 3 days · full gym"
          chip={
            <span className="lp-chip lp-chip-accent">
              <Sparkles size={12} aria-hidden /> Week 4
            </span>
          }
        />
        {days.map(([d, w, ex, st], i) => (
          <motion.div key={d} className="lp-row" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, ease: EASE, delay: 0.06 * i }}>
            <span>
              {w}
              <small>
                {d} · {ex}
              </small>
            </span>
            {st === "done" ? <span className="lp-chip lp-chip-good">Done</span> : st === "today" ? <span className="lp-chip lp-chip-accent">Today</span> : <span className="lp-chip">Next</span>}
          </motion.div>
        ))}
      </div>
      <div>
        <Title head="Why this plan" sub="From what you logged last week" />
        <div className="lp-row">
          <span>
            You finished 3 of 3 sessions
            <small>And nothing hurt</small>
          </span>
          <span className="lp-chip lp-chip-good">A little more</span>
        </div>
        <div className="lp-row">
          <span>
            Health check
            <small>Nothing flagged · normal plan</small>
          </span>
          <span className="lp-check">
            <Check size={13} aria-hidden />
          </span>
        </div>
        <div className="lp-row">
          <span>
            Your knee note
            <small>Jumps and deep lunges left out</small>
          </span>
          <span className="lp-chip">Filtered</span>
        </div>
      </div>
    </div>
  );
}

/**
 * The workout logger, playing itself: each set is ticked in turn, the rest timer starts, and the last set brings up a new record.
 * Runs only while it's on screen; with reduced motion it simply shows the finished state.
 */
function LogPreview() {
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0); // 0 nothing ticked … 3 all three ticked, 4 PR shown, 5 a beat before it starts again
  const [rest, setRest] = useState(90);

  useEffect(() => {
    if (reduce || !inView) return;
    const t = setTimeout(() => setStep((s) => (s >= 5 ? 0 : s + 1)), step === 0 ? 900 : step >= 4 ? 2600 : 1500);
    return () => clearTimeout(t);
  }, [step, inView, reduce]);
  useEffect(() => {
    // Each ticked set starts a fresh rest.
    const r = setTimeout(() => setRest(90), 0);
    return () => clearTimeout(r);
  }, [step]);
  useEffect(() => {
    if (reduce || step < 1 || step > 3 || !inView) return;
    const t = setInterval(() => setRest((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [step, inView, reduce]);

  const rows: [number, string, string, string][] = [
    [1, "30 × 10", "32.5", "10"],
    [2, "30 × 9", "32.5", "9"],
    [3, "30 × 8", "35", "8"],
  ];
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const shown = reduce ? 4 : step >= 5 ? 0 : step;
  return (
    <div ref={box}>
      <Title
        head="Upper body"
        sub="Today · 4 exercises"
        chip={
          <motion.span className="lp-chip lp-chip-accent" animate={shown >= 1 && shown <= 3 ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={{ duration: 0.4 }}>
            <Timer size={13} aria-hidden /> {shown >= 1 && shown <= 3 ? `Rest ${fmt(rest)}` : "Rest 1:30"}
          </motion.span>
        }
      />
      <div style={two}>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Incline dumbbell press</div>
          <table className="lp-table">
            <thead>
              <tr>
                <th>Set</th>
                <th>Previous</th>
                <th>kg</th>
                <th>Reps</th>
                <th aria-label="Done" />
              </tr>
            </thead>
            <tbody>
              {rows.map(([n, prev, kg, reps]) => {
                const done = shown >= n;
                const pr = n === 3 && shown >= 4;
                return (
                  <motion.tr key={n} animate={{ backgroundColor: done ? "rgba(16,185,129,0.07)" : "rgba(16,185,129,0)" }} transition={{ duration: 0.35 }}>
                    <td>{n}</td>
                    <td className="lp-dim">{prev}</td>
                    <td>
                      {kg}
                      <AnimatePresence>
                        {pr && (
                          <motion.span className="lp-pr-mini" initial={{ opacity: 0, scale: 0.4, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ type: "spring", stiffness: 380, damping: 14 }}>
                            <Trophy size={11} aria-hidden /> PR
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </td>
                    <td>{done ? reps : <span className="lp-dim">{reps}</span>}</td>
                    <td style={{ width: 28 }}>
                      <AnimatePresence>
                        {done && (
                          <motion.span className="lp-check" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
                            <Check size={13} aria-hidden />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Session so far</div>
          <div className="lp-row">
            <span>
              Sets done
              <small>Incline dumbbell press</small>
            </span>
            <motion.span key={shown >= 3 ? 3 : shown} className="lp-chip" initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={SPRING}>
              {Math.min(shown, 3)} of 3
            </motion.span>
          </div>
          <div className="lp-row">
            <span>
              Session volume
              <small>vs last week</small>
            </span>
            <span className="lp-chip lp-chip-good">{shown >= 3 ? "+8%" : shown >= 2 ? "+5%" : shown >= 1 ? "+2%" : "0%"}</span>
          </div>
          <div style={{ minHeight: 52 }}>
            <AnimatePresence>
              {shown >= 4 && (
                <motion.div className="lp-row" style={{ borderColor: "rgba(251,191,36,.45)", background: "rgba(251,191,36,.08)" }} initial={{ opacity: 0, y: 12, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
                  <span>
                    New record
                    <small>35 kg × 8 · best estimated 1RM yet</small>
                  </span>
                  <Trophy size={16} color="#fbbf24" aria-hidden />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrPreview() {
  const pts = [62, 64, 63, 67, 70, 69, 74, 78, 77, 82, 86, 92.5];
  const max = 95;
  const min = 55;
  const w = 100 / (pts.length - 1);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${(i * w).toFixed(2)},${(40 - ((p - min) / (max - min)) * 40).toFixed(2)}`).join(" ");
  return (
    <div style={two}>
      <div>
        <Title head="Bench press" sub="Estimated 1RM · 12 weeks" chip={<span className="lp-chip lp-chip-good">+30.5 kg</span>} />
        <svg viewBox="0 0 100 44" preserveAspectRatio="none" style={{ width: "100%", height: 150 }} aria-label="Estimated one-rep max rising from 62 to 92.5 kilograms" role="img">
          <defs>
            <linearGradient id="lp-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3b82f6" stopOpacity="0.35" />
              <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L100,44 L0,44 Z`} fill="url(#lp-area)" />
          <motion.path d={d} fill="none" stroke="#38bdf8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: EASE }} />
        </svg>
      </div>
      <div>
        <Title head="Personal records" sub="This month" />
        {[
          ["Bench press", "est. 1RM 92.5 kg"],
          ["Back squat", "5 × 120 kg"],
          ["5 km run", "24:10"],
        ].map(([name, val]) => (
          <div className="lp-row" key={name}>
            <span>
              {name}
              <small>{val}</small>
            </span>
            <Trophy size={16} color="#fbbf24" aria-label="Personal record" />
          </div>
        ))}
      </div>
    </div>
  );
}

function SchedulePreview() {
  return (
    <div>
      <Title head="Tuesday" sub="3 sessions · 1 class" chip={<span className="lp-chip">Week view</span>} />
      <div className="lp-slot">
        <time>07:00</time>
        <div className="lp-block lp-block-blue">
          PT · Sarah T.<small>Anytime Fitness Sengkang · 6 credits left</small>
        </div>
      </div>
      <div className="lp-slot">
        <time>08:00</time>
        <div className="lp-block lp-block-blue">
          PT · Ben L.<small>Same gym, back to back</small>
        </div>
      </div>
      <div className="lp-slot">
        <time>09:00</time>
        <div className="lp-block lp-block-travel">
          🚗 Travel time kept free<small style={{ color: "inherit", opacity: 0.8 }}>Sengkang → Tampines, worked out from the map</small>
        </div>
      </div>
      <div className="lp-slot">
        <time>09:45</time>
        <div className="lp-block">
          Group HIIT · Tampines
          <small>8 of 10 spots taken · 2 on the waitlist</small>
          <div className="lp-bar" style={{ marginTop: 6 }}>
            <i style={{ width: "80%" }} />
          </div>
        </div>
      </div>
      <div className="lp-slot">
        <time>18:00</time>
        <div className="lp-block lp-block-open">Open · clients can book this</div>
      </div>
    </div>
  );
}

function BookPreview() {
  const slots = ["Mon 7:00", "Mon 18:00", "Tue 7:00", "Wed 19:00", "Thu 7:00", "Sat 9:00"];
  return (
    <div style={two}>
      <div>
        <Title head="Book with Coach Aisha" sub="Open times this week" chip={<span className="lp-chip lp-chip-good">5 sessions left</span>} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {slots.map((t, i) => (
            <div key={t} className={`lp-block ${i === 3 ? "lp-block-blue" : ""}`} style={{ textAlign: "center" }}>
              {t}
              <small>{i === 3 ? "Booked" : "Open"}</small>
            </div>
          ))}
        </div>
      </div>
      <div>
        <Title head="Coming up" />
        <div className="lp-row">
          <span>
            PT with Aisha
            <small>Wed 19:00 · Anytime Fitness Sengkang</small>
          </span>
          <span className="lp-chip lp-chip-accent">Booked</span>
        </div>
        <div className="lp-row">
          <span>
            Group HIIT
            <small>Sat 9:00 · 3 class credits left</small>
          </span>
          <span className="lp-chip">7 of 10 spots</span>
        </div>
        <div className="lp-row">
          <span>
            From your coach
            <small>Upper body · set for today</small>
          </span>
          <span className="lp-chip lp-chip-good">Start</span>
        </div>
      </div>
    </div>
  );
}

function TeamPreview() {
  const rows: [string, string, string, string][] = [
    ["07:00", "Aisha", "PT · Sarah", "blue"],
    ["07:00", "Marcus", "Group HIIT · 9 of 12", "plain"],
    ["08:00", "Wei Ling", "PT · Daniel", "blue"],
    ["09:00", "Aisha", "Cover needed", "warn"],
    ["18:30", "Daniel", "Boxing class · 14 of 16", "plain"],
  ];
  return (
    <div>
      <Title head="Northside Strength · Today" sub="4 coaches · 2 classes" chip={<span className="lp-chip">Gym code 302 118</span>} />
      {rows.map(([t, coach, what, tone], i) => (
        <div className="lp-slot" key={i}>
          <time>{t}</time>
          <div className={`lp-block ${tone === "blue" ? "lp-block-blue" : tone === "warn" ? "lp-block-travel" : ""}`}>
            {what}
            <small style={tone === "warn" ? { color: "inherit", opacity: 0.8 } : undefined}>{coach}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function HoursPreview() {
  return (
    <div>
      <Title head="Hours this month" sub="Sessions and classes with attendance marked" chip={<span className="lp-chip lp-chip-good">Download CSV</span>} />
      <table className="lp-table">
        <thead>
          <tr>
            <th>Coach</th>
            <th>Sessions</th>
            <th>Classes</th>
            <th>Hours</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Aisha", 42, 6, "48"],
            ["Marcus", 37, 9, "46"],
            ["Wei Ling", 29, 4, "33"],
            ["Daniel", 18, 8, "26"],
          ].map(([n, s, c, h]) => (
            <tr key={n as string}>
              <td>{n}</td>
              <td>{s}</td>
              <td>{c}</td>
              <td>{h}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClassesPreview() {
  const rows: [string, number][] = [
    ["Group HIIT · Tue 7:00", 92],
    ["Boxing · Thu 18:30", 88],
    ["Mobility · Sat 9:00", 64],
    ["Spin · Wed 12:30", 41],
  ];
  return (
    <div style={two}>
      <div>
        <Title head="Class fill · last 30 days" sub="Average spots taken" chip={<span className="lp-chip lp-chip-accent">71% overall</span>} />
        {rows.map(([n, p], i) => (
          <div key={n} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
              <span>{n}</span>
              <span style={{ color: "var(--lp-muted)" }}>{p}%</span>
            </div>
            <div className="lp-bar">
              <motion.i initial={{ width: 0 }} animate={{ width: `${p}%` }} transition={{ duration: 0.6, ease: EASE, delay: 0.08 * i }} />
            </div>
          </div>
        ))}
      </div>
      <div>
        <Title head="Good to know" />
        <div className="lp-row">
          <span>
            Waitlist joins
            <small>People who wanted a full class</small>
          </span>
          <span className="lp-chip">23</span>
        </div>
        <div className="lp-row">
          <span>
            No-shows
            <small>Across all classes</small>
          </span>
          <span className="lp-chip lp-chip-warn">6%</span>
        </div>
        <div className="lp-row">
          <span>
            Full classes
            <small>Every spot taken</small>
          </span>
          <span className="lp-chip lp-chip-good">11</span>
        </div>
      </div>
    </div>
  );
}
