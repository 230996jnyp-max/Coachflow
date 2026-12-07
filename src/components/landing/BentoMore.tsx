"use client";

import { CalendarCheck, Check, Download, Lock, Mic, PauseCircle, RotateCcw, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GYM_PERMS, STARTER_ROLES } from "@/lib/gymPerms";
import { AI_PRICE } from "./audiences";
import { EASE, Sample, SPRING, SpotCard } from "./ui";

/* ======================= training solo ======================= */

/** The AI trainer's weekly adjustment: finish most of the week without pain and it steps up; miss half or report pain and it eases off. */
export function AdaptCard() {
  const opts = [
    { id: "all", label: "Did all 3, felt good", done: 3, pain: 2 },
    { id: "some", label: "Did 2 of 3", done: 2, pain: 2 },
    { id: "hurt", label: "Missed most, or it hurt", done: 1, pain: 7 },
  ] as const;
  const [pick, setPick] = useState<(typeof opts)[number]["id"]>("all");
  const o = opts.find((x) => x.id === pick)!;
  const completion = o.done / 3;
  const result = o.pain >= 6 || completion < 0.5 ? { t: "A little easier next week", tone: "lp-chip-warn" } : completion >= 0.8 && o.pain <= 3 ? { t: "A little more next week", tone: "lp-chip-good" } : { t: "Same as planned", tone: "lp-chip-accent" };
  return (
    <SpotCard className="lp-card">
      <h3>Next week adapts to this week.</h3>
      <p>Your AI trainer looks at what you actually logged, and how it felt, before it writes the next plan.</p>
      <div className="lp-widget">
        <Sample />
        <div style={{ color: "var(--lp-muted)", fontSize: 13, marginBottom: 10 }}>How did this week go?</div>
        <div className="lp-btns" style={{ marginTop: 0 }}>
          {opts.map((x) => (
            <button key={x.id} type="button" className="lp-mini" aria-pressed={pick === x.id} onClick={() => setPick(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
            <span>Sessions done</span>
            <span style={{ color: "var(--lp-muted)" }}>{o.done} of 3</span>
          </div>
          <div className="lp-bar">
            <motion.i animate={{ width: `${completion * 100}%` }} transition={SPRING} />
          </div>
        </div>
        <div className="lp-row" style={{ marginTop: 14 }} aria-live="polite">
          <span>
            Next week&apos;s plan
            <small>{o.pain >= 6 ? "Pain was reported, so it backs off" : `Based on ${o.done} of 3 sessions`}</small>
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={result.t} className={`lp-chip ${result.tone}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SPRING}>
              {result.t}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </SpotCard>
  );
}

export function HurtsCard() {
  const [paused, setPaused] = useState(false);
  return (
    <SpotCard className="lp-card">
      <h3>Something hurts? It pauses.</h3>
      <p>One tap stops the plan until you say it has been looked at. Safety never sits behind the paywall.</p>
      <div className="lp-widget">
        <Sample />
        <AnimatePresence mode="wait" initial={false}>
          {paused ? (
            <motion.div key="p" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
              <div className="lp-row" style={{ borderColor: "rgba(245,158,11,.45)", background: "rgba(245,158,11,.08)" }}>
                <span>
                  Plan paused
                  <small>Get it looked at, then tell us</small>
                </span>
                <PauseCircle size={18} color="#fbbf24" aria-hidden />
              </div>
              <button type="button" className="lp-mini" style={{ marginTop: 12 }} onClick={() => setPaused(false)}>
                <Check size={14} aria-hidden /> It&apos;s been looked at
              </button>
            </motion.div>
          ) : (
            <motion.div key="a" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
              <div className="lp-row">
                <span>
                  Upper body + core
                  <small>Today · 45 min</small>
                </span>
                <span className="lp-chip lp-chip-accent">Today</span>
              </div>
              <button type="button" className="lp-mini lp-mini-warn" style={{ marginTop: 12 }} onClick={() => setPaused(true)}>
                Something hurts
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </SpotCard>
  );
}

const SAYINGS: { say: string; reply: string; free: boolean }[] = [
  { say: "Start my workout", reply: "Starting Upper body + core: 4 exercises.", free: true },
  { say: "Log my weight 72.5", reply: "Logged your weight: 72.5 kg.", free: true },
  { say: "How did my week go?", reply: "3 workouts, 2 new records, and you trained 20 minutes more than last week.", free: false },
];

export function AssistantCard() {
  const [i, setI] = useState<number | null>(null);
  const s = i === null ? null : SAYINGS[i];
  return (
    <SpotCard className="lp-card">
      <h3>Just say it.</h3>
      <p>Tap the mic and talk. Simple commands are free for everyone; asking in your own words comes with the AI trainer.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0 }}>
          {SAYINGS.map((x, k) => (
            <button key={x.say} type="button" className="lp-mini" aria-pressed={i === k} onClick={() => setI(k)}>
              <Mic size={13} aria-hidden /> {x.say}
            </button>
          ))}
        </div>
        <div style={{ minHeight: 70, marginTop: 14 }} aria-live="polite">
          <AnimatePresence mode="wait">
            {s && (
              <motion.div key={s.say} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
                <div className="lp-row">
                  <span>
                    {s.reply}
                    <small>{s.free ? "Free command" : `Your own words · with the AI trainer (${AI_PRICE}/month)`}</small>
                  </span>
                  {!s.free && <Sparkles size={16} color="#38bdf8" aria-hidden />}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </SpotCard>
  );
}

const MEALS: { name: string; kcal: number; p: number; c: number; f: number }[] = [
  { name: "Chicken rice", kcal: 610, p: 32, c: 75, f: 20 },
  { name: "Oats with banana", kcal: 380, p: 12, c: 68, f: 7 },
  { name: "Nasi lemak with egg", kcal: 650, p: 20, c: 80, f: 28 },
];

export function FoodCard() {
  const [i, setI] = useState(0);
  const m = MEALS[i];
  const total = m.p * 4 + m.c * 4 + m.f * 9;
  return (
    <SpotCard className="lp-card">
      <h3>Snap a photo or type a meal.</h3>
      <p>AI estimates calories and macros for any cuisine, and you can change anything before saving. Photos are read and thrown away. Free.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 14 }}>
          {MEALS.map((x, k) => (
            <button key={x.name} type="button" className="lp-mini" aria-pressed={i === k} onClick={() => setI(k)}>
              {x.name}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={m.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: EASE }}>
            <div className="lp-ui-title">
              <b>{m.name}</b>
              <span className="lp-chip lp-chip-accent">Estimate · editable</span>
            </div>
            <div className="lp-macros">
              <div>
                <b>{m.kcal}</b>
                <span>kcal</span>
              </div>
              {(
                [
                  ["Protein", m.p, 4, "#38bdf8"],
                  ["Carbs", m.c, 4, "#3b82f6"],
                  ["Fat", m.f, 9, "#a78bfa"],
                ] as const
              ).map(([label, g, k, color]) => (
                <div key={label}>
                  <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--lp-muted)" }}>
                    {label}
                    <span>{g} g</span>
                  </span>
                  <div className="lp-bar" style={{ marginTop: 6 }}>
                    <motion.i initial={{ width: 0 }} animate={{ width: `${((g * k) / total) * 100}%` }} transition={{ duration: 0.5, ease: EASE }} style={{ background: color }} />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </SpotCard>
  );
}

/* ======================= a coach's client ======================= */

const SLOTS = ["Mon 7:00", "Mon 18:00", "Tue 7:00", "Wed 19:00", "Thu 7:00", "Sat 9:00"];

export function BookCard() {
  const [booked, setBooked] = useState<number | null>(null);
  return (
    <SpotCard className="lp-card">
      <h3>Book your coach in a tap.</h3>
      <p>See your coach&apos;s open times and book one. Add it to your calendar with reminders a day and an hour before.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-slots">
          {SLOTS.map((t, i) => (
            <button key={t} type="button" className={`lp-block lp-slot-btn ${booked === i ? "lp-block-blue" : ""}`} aria-pressed={booked === i} onClick={() => setBooked(i)}>
              {t}
              <small>{booked === i ? "Booked" : "Open"}</small>
            </button>
          ))}
        </div>
        <div style={{ minHeight: 56, marginTop: 12 }} aria-live="polite">
          <AnimatePresence mode="wait">
            {booked !== null && (
              <motion.div key={booked} className="lp-row" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}>
                <span>
                  PT with Aisha · {SLOTS[booked]}
                  <small>Anytime Fitness Sengkang</small>
                </span>
                <span className="lp-chip lp-chip-good">
                  <CalendarCheck size={12} aria-hidden /> Booked
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </SpotCard>
  );
}

export function CreditsCard() {
  const [left, setLeft] = useState(3);
  const low = left <= 1;
  return (
    <SpotCard className="lp-card">
      <h3>Always know what&apos;s left.</h3>
      <p>Sessions and class credits are on your home screen. At 1 left, you and your coach both get a heads-up.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-row">
          <span>
            PT sessions
            <small>10-session package</small>
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={left} className={`lp-credit lp-chip ${low ? "lp-chip-warn" : "lp-chip-good"}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={SPRING}>
              {left} left
            </motion.span>
          </AnimatePresence>
        </div>
        <p style={{ margin: "10px 2px 0", color: "var(--lp-muted)", fontSize: 12.5, minHeight: 34 }} aria-live="polite">
          {left === 0 ? "No sessions left: time to top up with your coach." : low ? "1 session left: you and your coach have been told." : "Your coach marks each session, and a credit comes off."}
        </p>
        <div className="lp-btns">
          <button type="button" className="lp-mini" disabled={left === 0} onClick={() => setLeft((n) => Math.max(0, n - 1))}>
            <Check size={14} aria-hidden /> Finish a session
          </button>
          {left < 3 && (
            <button type="button" className="lp-mini" onClick={() => setLeft(3)} aria-label="Reset">
              <RotateCcw size={14} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </SpotCard>
  );
}

export function RestCard() {
  const [sec, setSec] = useState<number | null>(null);
  useEffect(() => {
    if (sec === null || sec <= 0) return;
    const t = setTimeout(() => setSec((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(t);
  }, [sec]);
  const total = 90;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <SpotCard className="lp-card">
      <h3>The rest timer starts itself.</h3>
      <p>Tick a set and your rest starts counting down. No guessing, no extra app.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-set">
          <span className="lp-set-n">2</span>
          <span style={{ fontSize: 13 }}>
            Goblet squat
            <small style={{ display: "block", color: "var(--lp-muted)" }}>20 kg × 10</small>
          </span>
          {sec === null ? (
            <button type="button" className="lp-mini" onClick={() => setSec(total)}>
              <Check size={14} aria-hidden /> Done
            </button>
          ) : (
            <span className="lp-check">
              <Check size={13} aria-hidden />
            </span>
          )}
        </div>
        <div style={{ minHeight: 56, marginTop: 14 }} aria-live="off">
          {sec !== null && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className="lp-chip lp-chip-accent">{sec > 0 ? `Rest ${fmt(sec)}` : "Rest done: next set"}</span>
                <button type="button" className="lp-mini" style={{ minHeight: 30 }} onClick={() => setSec(null)} aria-label="Reset">
                  <RotateCcw size={13} aria-hidden />
                </button>
              </div>
              <div className="lp-bar">
                <i style={{ width: `${(sec / total) * 100}%`, transition: "width 1s linear" }} />
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </SpotCard>
  );
}

/* ======================= a gym ======================= */

const HOURS: Record<string, [string, number][]> = {
  November: [
    ["Aisha", 48],
    ["Marcus", 46],
    ["Wei Ling", 33],
    ["Daniel", 26],
  ],
  October: [
    ["Aisha", 44],
    ["Marcus", 49],
    ["Wei Ling", 30],
    ["Daniel", 21],
  ],
};

export function HoursCard() {
  const [month, setMonth] = useState("November");
  const rows = HOURS[month];
  const total = rows.reduce((n, [, h]) => n + h, 0);
  return (
    <SpotCard className="lp-card">
      <h3>Hours for payroll, done.</h3>
      <p>Completed sessions and classes per coach for any month, ready as a CSV.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 12 }}>
          {Object.keys(HOURS).map((m) => (
            <button key={m} type="button" className="lp-mini" aria-pressed={month === m} onClick={() => setMonth(m)}>
              {m}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={month} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {rows.map(([n, h]) => (
              <div key={n} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 2px", borderTop: "1px solid var(--lp-line)" }}>
                <span>{n}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{h} h</span>
              </div>
            ))}
            <div className="lp-row" style={{ marginTop: 10 }}>
              <span>
                {total} hours
                <small>{month}</small>
              </span>
              <span className="lp-chip lp-chip-good">
                <Download size={12} aria-hidden /> CSV
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </SpotCard>
  );
}

export function ClassFillCard() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const rows: [string, number][] = [
    ["HIIT · Tue 7:00", 92],
    ["Boxing · Thu 18:30", 88],
    ["Mobility · Sat 9:00", 64],
    ["Spin · Wed 12:30", 41],
  ];
  return (
    <SpotCard className="lp-card">
      <h3>See which classes fill.</h3>
      <p>Average fill, waitlist joins and no-shows per class, so you know what to add and what to drop.</p>
      <div className="lp-widget" ref={ref}>
        <Sample />
        {rows.map(([n, p], i) => (
          <div key={n} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 5 }}>
              <span>{n}</span>
              <span style={{ color: "var(--lp-muted)" }}>{p}%</span>
            </div>
            <div className="lp-bar">
              <motion.i initial={{ width: 0 }} animate={{ width: seen ? `${p}%` : 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.08 * i }} style={p < 50 ? { background: "#f59e0b" } : undefined} />
            </div>
          </div>
        ))}
      </div>
    </SpotCard>
  );
}

const TEAM: { t: string; coach: string; what: string; kind: "pt" | "class" | "cover" }[] = [
  { t: "07:00", coach: "Aisha", what: "PT · Sarah", kind: "pt" },
  { t: "07:00", coach: "Marcus", what: "Group HIIT · 9 of 12", kind: "class" },
  { t: "08:00", coach: "Wei Ling", what: "PT · Daniel", kind: "pt" },
  { t: "09:00", coach: "Aisha", what: "Mobility class · needs cover", kind: "cover" },
  { t: "12:30", coach: "Marcus", what: "Spin · 5 of 14", kind: "class" },
  { t: "18:30", coach: "Wei Ling", what: "Boxing · 14 of 16", kind: "class" },
];

export function TeamCard() {
  const coaches = ["Everyone", "Aisha", "Marcus", "Wei Ling"];
  const [who, setWho] = useState("Everyone");
  const rows = TEAM.filter((r) => who === "Everyone" || r.coach === who);
  return (
    <SpotCard className="lp-card">
      <h3>One schedule for every coach.</h3>
      <p>Sessions and classes across the team, with a client&apos;s first name only. Create classes and arrange cover from the same view.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 12 }}>
          {coaches.map((c) => (
            <button key={c} type="button" className="lp-mini" aria-pressed={who === c} onClick={() => setWho(c)}>
              {c}
            </button>
          ))}
        </div>
        <motion.div layout transition={SPRING}>
          <AnimatePresence initial={false} mode="popLayout">
            {rows.map((r) => (
              <motion.div key={r.t + r.what} layout className="lp-slot" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.2, ease: EASE }} style={{ marginTop: 8 }}>
                <time>{r.t}</time>
                <div className={`lp-block ${r.kind === "pt" ? "lp-block-blue" : r.kind === "cover" ? "lp-block-travel" : ""}`}>
                  {r.what}
                  <small style={r.kind === "cover" ? { color: "inherit", opacity: 0.8 } : undefined}>{r.coach}</small>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </SpotCard>
  );
}

const PERF: Record<string, { attended: number; retained: number; active: number }> = {
  Aisha: { attended: 96, retained: 91, active: 28 },
  Marcus: { attended: 89, retained: 84, active: 22 },
  "Wei Ling": { attended: 93, retained: 78, active: 17 },
};

export function CoachPerfCard() {
  const [who, setWho] = useState("Aisha");
  const p = PERF[who];
  return (
    <SpotCard className="lp-card">
      <h3>How each coach is doing.</h3>
      <p>Attendance, client retention and activity per coach. Numbers only, never private notes.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 12 }}>
          {Object.keys(PERF).map((c) => (
            <button key={c} type="button" className="lp-mini" aria-pressed={who === c} onClick={() => setWho(c)}>
              {c}
            </button>
          ))}
        </div>
        {(
          [
            ["Sessions attended", `${p.attended}%`, p.attended],
            ["Client retention", `${p.retained}%`, p.retained],
          ] as const
        ).map(([label, v, n]) => (
          <div key={label} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 5 }}>
              <span>{label}</span>
              <span style={{ color: "var(--lp-muted)" }}>{v}</span>
            </div>
            <div className="lp-bar">
              <motion.i animate={{ width: `${n}%` }} transition={SPRING} />
            </div>
          </div>
        ))}
        <div className="lp-row">
          <span>
            Active clients
            <small>This month</small>
          </span>
          <span className="lp-chip">{p.active}</span>
        </div>
      </div>
    </SpotCard>
  );
}

export function GymRolesCard() {
  const roles = STARTER_ROLES.map((r) => r.name);
  const [role, setRole] = useState("Manager");
  const r = STARTER_ROLES.find((x) => x.name === role)!;
  return (
    <SpotCard className="lp-card">
      <h3>Staff see only what their role allows.</h3>
      <p>Every gym starts with these roles. Change them, or make your own, and give one to each person.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 12 }}>
          {roles.map((n) => (
            <button key={n} type="button" className="lp-mini" aria-pressed={role === n} onClick={() => setRole(n)}>
              {n === "Owner" && <Lock size={12} aria-hidden />} {n}
            </button>
          ))}
        </div>
        <ul className="lp-perms">
          {GYM_PERMS.map((p) => {
            const on = r.perms.includes(p.id);
            return (
              <motion.li key={p.id} animate={{ opacity: on ? 1 : 0.38 }} transition={{ duration: 0.18 }}>
                <span className={on ? "lp-check" : "lp-check lp-check-off"} aria-hidden>
                  {on ? <Check size={13} /> : null}
                </span>
                <span>
                  {p.label}
                  <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                    {on ? " (allowed)" : " (not allowed)"}
                  </span>
                </span>
              </motion.li>
            );
          })}
        </ul>
        {role === "Owner" && <p style={{ margin: "10px 2px 0", color: "var(--lp-muted)", fontSize: 12.5 }}>The owner always has everything, and that can&apos;t be changed.</p>}
      </div>
    </SpotCard>
  );
}

