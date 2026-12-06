"use client";

import { ArrowRight, Check, Timer, Trophy } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EASE, SPRING } from "./ui";

const HEADLINE = "The operating system for modern coaches, gyms & athletes.";

type Tab = "log" | "schedule" | "prs";
const TABS: { id: Tab; label: string }[] = [
  { id: "log", label: "Workout logger" },
  { id: "schedule", label: "Smart schedule" },
  { id: "prs", label: "Progress & PRs" },
];

export function Hero() {
  const reduce = useReducedMotion();
  const words = HEADLINE.split(" ");
  return (
    <section className="lp-hero" aria-labelledby="lp-h1">
      <div className="lp-hero-glow" aria-hidden />
      <div className="lp-wrap">
        <div className="lp-hero-copy">
          <motion.span className="lp-pill" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
            <span aria-hidden>✨</span> Built for coaches, gyms &amp; people who train
          </motion.span>
          <h1 id="lp-h1" className="lp-h1 lp-grad" aria-label={HEADLINE}>
            {words.map((w, i) => (
              <motion.span
                key={i}
                className="lp-word"
                aria-hidden
                initial={reduce ? false : { opacity: 0, y: "0.35em", filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.2, ease: EASE, delay: 0.05 + i * 0.035 }}
              >
                {w}
                {i < words.length - 1 ? " " : ""}
              </motion.span>
            ))}
          </h1>
          <motion.p className="lp-lede" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: 0.35 }}>
            Run one-to-one and group coaching, fill your gym&apos;s schedule, log every set in any sport and spot every PR, or train on your own with an AI
            trainer. One fast app.
          </motion.p>
          <motion.div className="lp-cta-row" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: 0.45 }}>
            <Link href="/signup" className="lp-btn lp-btn-primary lp-btn-lg">
              Start free <ArrowRight size={18} aria-hidden />
            </Link>
            <a href="#features" className="lp-btn lp-btn-ghost lp-btn-lg">
              Try the live demos
            </a>
          </motion.div>
          <motion.p className="lp-micro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.55 }}>
            Free to train on your own · 30 days free for coaches and gyms · No card needed
          </motion.p>
        </div>
        <ProductWindow />
      </div>
    </section>
  );
}

/** The tilted CoachFlow window. Follows the cursor a little on a mouse; flat on touch screens and with reduced motion. */
function ProductWindow() {
  const [tab, setTab] = useState<Tab>("log");
  const reduce = useReducedMotion();
  const [fine, setFine] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rx = useSpring(useTransform(py, [-0.5, 0.5], [9, 3]), { stiffness: 140, damping: 18 });
  const ry = useSpring(useTransform(px, [-0.5, 0.5], [-6, 6]), { stiffness: 140, damping: 18 });
  const tilt = fine && !reduce;

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (min-width: 900px)");
    const set = () => setFine(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const onMove = (e: React.PointerEvent) => {
    if (!tilt || !stage.current) return;
    const r = stage.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <motion.div
      ref={stage}
      className="lp-stage"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.3 }}
    >
      <motion.div className="lp-window" style={tilt ? { rotateX: rx, rotateY: ry } : { rotateX: reduce ? 0 : 6 }}>
        <div className="lp-window-bar">
          <span className="lp-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <div className="lp-tabs" role="tablist" aria-label="CoachFlow preview">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" id={`lp-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="lp-preview" className="lp-tab" onClick={() => setTab(t.id)}>
                {tab === t.id && <motion.span layoutId="lp-hero-tab" className="lp-tab-pill" transition={SPRING} />}
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="lp-window-body" id="lp-preview" role="tabpanel" aria-labelledby={`lp-tab-${tab}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2, ease: EASE }}>
              {tab === "log" ? <LogPreview /> : tab === "schedule" ? <SchedulePreview /> : <PrPreview />}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}

function LogPreview() {
  const rows: [number, string, string, string, boolean][] = [
    [1, "30 × 10", "32.5", "10", true],
    [2, "30 × 9", "32.5", "9", true],
    [3, "30 × 8", "32.5", "8", false],
  ];
  return (
    <div>
      <div className="lp-ui-title">
        <div>
          <b>Upper body</b>
          <span style={{ display: "block" }}>Today · 4 exercises</span>
        </div>
        <span className="lp-chip lp-chip-accent">
          <Timer size={13} aria-hidden /> Rest 1:30
        </span>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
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
              {rows.map(([n, prev, kg, reps, done]) => (
                <tr key={n}>
                  <td>{n}</td>
                  <td className="lp-dim">{prev}</td>
                  <td>{kg}</td>
                  <td>{done ? reps : <span className="lp-dim">{reps}</span>}</td>
                  <td>{done && <span className="lp-check"><Check size={13} aria-hidden /></span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Romanian deadlift</div>
          <table className="lp-table">
            <thead>
              <tr>
                <th>Set</th>
                <th>Previous</th>
                <th>kg</th>
                <th>Reps</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td className="lp-dim">60 × 10</td>
                <td>62.5</td>
                <td>10</td>
              </tr>
              <tr>
                <td>2</td>
                <td className="lp-dim">60 × 10</td>
                <td>62.5</td>
                <td className="lp-dim">10</td>
              </tr>
            </tbody>
          </table>
          <div className="lp-row" style={{ marginTop: 12 }}>
            <span>
              Session volume
              <small>vs last week</small>
            </span>
            <span className="lp-chip lp-chip-good">+6%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SchedulePreview() {
  return (
    <div>
      <div className="lp-ui-title">
        <div>
          <b>Tuesday</b>
          <span style={{ display: "block" }}>3 sessions · 1 class</span>
        </div>
        <span className="lp-chip">Week view</span>
      </div>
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

function PrPreview() {
  const pts = [62, 64, 63, 67, 70, 69, 74, 78, 77, 82, 86, 92.5];
  const max = 95;
  const min = 55;
  const w = 100 / (pts.length - 1);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${(i * w).toFixed(2)},${(40 - ((p - min) / (max - min)) * 40).toFixed(2)}`).join(" ");
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
      <div>
        <div className="lp-ui-title">
          <div>
            <b>Bench press</b>
            <span style={{ display: "block" }}>Estimated 1RM · 12 weeks</span>
          </div>
          <span className="lp-chip lp-chip-good">+30.5 kg</span>
        </div>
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
        <div className="lp-ui-title">
          <b>Personal records</b>
          <span>This month</span>
        </div>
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
