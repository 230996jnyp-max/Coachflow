"use client";

import { ArrowDown, Building2, Check, RotateCcw, Trophy, User, Users } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Aud } from "./audiences";
import { AdaptCard, AssistantCard, BookCard, ClassFillCard, CoachPerfCard, CreditsCard, FoodCard, GymRolesCard, HoursCard, HurtsCard, RestCard, TeamCard } from "./BentoMore";
import { EASE, Reveal, Sample, SectionHead, SPRING, SpotCard } from "./ui";

const HEAD: Record<Aud, { title: string; sub: string }> = {
  solo: { title: "Everything you need to train on your own.", sub: "Every card is a small working sample of the real app. Click around: nothing is saved." },
  client: { title: "Your training, between sessions too.", sub: "Every card is a small working sample of the real app. Click around: nothing is saved." },
  coach: { title: "Try it right here.", sub: "Every card is a small working sample of the real app. Click around: nothing is saved." },
  gym: { title: "Your whole gym, at a glance.", sub: "Every card is a small working sample of the real app. Click around: nothing is saved." },
};

/** Six cards per audience, in the order wide, narrow, narrow, wide, narrow, wide (single column on phones). */
const CARDS: Record<Aud, (() => React.ReactNode)[]> = {
  solo: [() => <AdaptCard />, () => <HurtsCard />, () => <AssistantCard />, () => <FoodCard />, () => <PrCard />, () => <SportsCard />],
  client: [() => <BookCard />, () => <CreditsCard />, () => <RestCard />, () => <CodesCard variant="client" />, () => <PrCard />, () => <SportsCard />],
  coach: [() => <NotesCard />, () => <AttendanceCard />, () => <BufferCard />, () => <SportsCard />, () => <PrCard />, () => <CodesCard variant="coach" />],
  gym: [() => <CodesCard variant="gym" />, () => <HoursCard />, () => <ClassFillCard />, () => <TeamCard />, () => <CoachPerfCard />, () => <GymRolesCard />],
};
const WIDE = [true, false, false, true, false, true];

export function Bento({ aud }: { aud: Aud }) {
  const h = HEAD[aud];
  return (
    <section className="lp-section" id="features" aria-labelledby="lp-feat">
      <div className="lp-wrap">
        <SectionHead id="lp-feat" eyebrow="Features" title={h.title} sub={h.sub} />
        <div className="lp-bento" key={aud}>
          {CARDS[aud].map((Card, i) => (
            <Reveal key={i} className={WIDE[i] ? "lp-wide" : undefined} delay={i % 2 ? 0.05 : 0}>
              <Card />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 1. messy notes -> structured workout ---------------- */

const NOTES: Record<string, { raw: string; rows: [string, string, string][]; cols: [string, string] }> = {
  Strength: {
    raw: "DB incline 4x8-10 @ 30kg\nRDL 3x10 @ 60\nplank 3 x 45s",
    cols: ["Sets × reps", "Load"],
    rows: [
      ["Incline dumbbell press", "4 × 8–10", "30 kg"],
      ["Romanian deadlift", "3 × 10", "60 kg"],
      ["Plank", "3 × 45 s", "—"],
    ],
  },
  Boxing: {
    raw: "bag work 6 rds x 3min\nskipping 3x2min\nshadow 3 rounds, 1 min rest",
    cols: ["Rounds × time", "Rest"],
    rows: [
      ["Heavy bag", "6 × 3 min", "—"],
      ["Skipping", "3 × 2 min", "—"],
      ["Shadow boxing", "3 rounds", "1 min"],
    ],
  },
  Swimming: {
    raw: "free 4x100m on 1:45\nkick 4x50\npull 200 easy",
    cols: ["Distance", "Target"],
    rows: [
      ["Freestyle", "4 × 100 m", "1:45 each"],
      ["Kick", "4 × 50 m", "—"],
      ["Pull", "200 m", "Easy"],
    ],
  },
};

function NotesCard() {
  const sports = Object.keys(NOTES);
  const [i, setI] = useState(0);
  const [run, setRun] = useState(0);
  const reduce = useReducedMotion();
  const s = NOTES[sports[i]];
  return (
    <SpotCard className="lp-card">
      <h3>Paste messy notes. Get structured workouts.</h3>
      <p>Notes from WhatsApp, your phone or even a photo: AI reads them and turns them into a workout you can assign and log.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-pipe">
          <AnimatePresence mode="wait" initial={false}>
            <motion.pre key={sports[i]} className="lp-notes" style={{ margin: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {s.raw}
            </motion.pre>
          </AnimatePresence>
          <svg className="lp-wire" viewBox="0 0 64 24" aria-hidden>
            <line x1="0" y1="12" x2="64" y2="12" style={{ stroke: "var(--lp-line)" }} strokeWidth="2" />
            {!reduce && (
              <motion.circle key={run} r="4" cy="12" style={{ fill: "var(--lp-accent-2)", filter: "drop-shadow(0 0 6px var(--lp-accent-2))" }} initial={{ cx: 0, opacity: 0 }} animate={{ cx: [0, 64], opacity: [0, 1, 1, 0] }} transition={{ duration: 0.7, ease: "easeInOut" }} />
            )}
          </svg>
          <div className="lp-wire-down" aria-hidden>
            <ArrowDown size={18} className="lp-c-accent" />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={sports[i]} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: 0.25, ease: EASE, delay: reduce ? 0 : 0.35 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <b style={{ fontSize: 13 }}>{sports[i]} session</b>
                <span className="lp-chip lp-chip-good">
                  <Check size={12} aria-hidden /> Read by AI
                </span>
              </div>
              <table className="lp-table">
                <thead>
                  <tr>
                    <th>Exercise</th>
                    <th>{s.cols[0]}</th>
                    <th>{s.cols[1]}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r) => (
                    <tr key={r[0]}>
                      <td>{r[0]}</td>
                      <td>{r[1]}</td>
                      <td className="lp-dim">{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="lp-btns">
          {sports.map((name, k) => (
            <button
              key={name}
              type="button"
              className="lp-mini"
              aria-pressed={k === i}
              onClick={() => {
                setI(k);
                setRun((n) => n + 1);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </SpotCard>
  );
}

/* ---------------- 2. attendance & credits ---------------- */

function AttendanceCard() {
  const [state, setState] = useState<"open" | "present" | "noshow">("open");
  const label = state === "present" ? "9 credits" : state === "noshow" ? "No-show logged" : "10 credits";
  const tone = state === "present" ? "lp-chip-good" : state === "noshow" ? "lp-chip-warn" : "";
  return (
    <SpotCard className="lp-card">
      <h3>Attendance and credits, settled for you</h3>
      <p>Mark who came. Credits come off on their own, and your no-show policy decides the rest.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-row">
          <span>
            Sarah T.
            <small>PT · Today 7:00</small>
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={state} className={`lp-credit lp-chip ${tone}`} initial={{ opacity: 0, y: 8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={SPRING}>
              {label}
            </motion.span>
          </AnimatePresence>
        </div>
        <p style={{ margin: "10px 2px 0", color: "var(--lp-muted)", fontSize: 12.5, minHeight: 36 }} aria-live="polite">
          {state === "present" ? "Present: one session credit used, 10 → 9." : state === "noshow" ? "No-show: kept or returned as your late-cancel and no-show policy says." : "Tap what happened."}
        </p>
        <div className="lp-btns">
          <button type="button" className="lp-mini lp-mini-good" aria-pressed={state === "present"} onClick={() => setState("present")}>
            <Check size={14} aria-hidden /> Present
          </button>
          <button type="button" className="lp-mini lp-mini-warn" aria-pressed={state === "noshow"} onClick={() => setState("noshow")}>
            No-show
          </button>
          {state !== "open" && (
            <button type="button" className="lp-mini" onClick={() => setState("open")} aria-label="Undo">
              <RotateCcw size={14} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </SpotCard>
  );
}

/* ---------------- 3. travel buffer ---------------- */

function BufferCard() {
  const [far, setFar] = useState(false);
  return (
    <SpotCard className="lp-card">
      <h3>Travel time, kept free</h3>
      <p>When your next session is at a different gym, the travel time is blocked out so it can&apos;t be booked.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-btns" style={{ marginTop: 0, marginBottom: 12 }}>
          <button type="button" className="lp-mini" aria-pressed={!far} onClick={() => setFar(false)}>
            Same gym
          </button>
          <button type="button" className="lp-mini" aria-pressed={far} onClick={() => setFar(true)}>
            Different gym
          </button>
        </div>
        <div className="lp-slot">
          <time>07:00</time>
          <div className="lp-block lp-block-blue">
            PT · Sarah<small>Sengkang</small>
          </div>
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {far ? (
            <motion.div key="t" className="lp-slot" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }}>
              <time>08:00</time>
              <div className="lp-block lp-block-travel">🚗 Travel time kept free</div>
            </motion.div>
          ) : (
            <motion.div key="o" className="lp-slot" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }}>
              <time>08:00</time>
              <div className="lp-block lp-block-open">Open back to back · no travel</div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="lp-slot">
          <time>{far ? "08:45" : "08:00"}</time>
          <div className="lp-block lp-block-blue">
            PT · Ben<small>{far ? "Tampines" : "Sengkang"}</small>
          </div>
        </div>
      </div>
    </SpotCard>
  );
}

/* ---------------- 4. multi-sport logging ---------------- */

const SPORTS: { name: string; cols: string[]; rows: string[][] }[] = [
  { name: "Strength", cols: ["Exercise", "kg", "Reps"], rows: [["Back squat", "100", "5"], ["Bench press", "80", "6"]] },
  { name: "Powerlifting", cols: ["Lift", "kg", "Reps", "Est. 1RM"], rows: [["Deadlift", "180", "3", "198"], ["Squat", "150", "2", "160"]] },
  { name: "Boxing", cols: ["Drill", "Rounds", "Time"], rows: [["Heavy bag", "6", "3:00"], ["Pad work", "4", "2:00"]] },
  { name: "Swimming", cols: ["Set", "Distance", "Time"], rows: [["Freestyle", "400 m", "7:20"], ["Kick", "200 m", "4:40"]] },
  { name: "Basketball", cols: ["Drill", "Reps", "Time"], rows: [["Free throws", "50", "—"], ["Suicides", "6", "0:32"]] },
  { name: "Yoga", cols: ["Pose", "Hold"], rows: [["Warrior II", "0:45"], ["Pigeon", "1:30"]] },
];

function SportsCard() {
  const [i, setI] = useState(0);
  const s = SPORTS[i];
  return (
    <SpotCard className="lp-card">
      <h3>Every sport, logged the way it&apos;s trained.</h3>
      <p>Eight sports are built in, each with a drill library that grows to about 300 drills. Add any other sport and AI sets up how it&apos;s tracked.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-sports" role="group" aria-label="Sport">
          {SPORTS.map((x, k) => (
            <button key={x.name} type="button" className="lp-mini" aria-pressed={k === i} onClick={() => setI(k)}>
              {x.name}
            </button>
          ))}
          <span className="lp-chip" style={{ alignSelf: "center" }}>
            + any sport with AI
          </span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={s.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2, ease: EASE }}>
            <table className="lp-table">
              <thead>
                <tr>
                  {s.cols.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.rows.map((r) => (
                  <tr key={r[0]}>
                    {r.map((c, k) => (
                      <td key={k}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        </AnimatePresence>
      </div>
    </SpotCard>
  );
}

/* ---------------- 5. beat last time + PR ---------------- */

function PrCard() {
  const [done, setDone] = useState(false);
  return (
    <SpotCard className="lp-card">
      <h3>Beat last time. See the PR.</h3>
      <p>Last time&apos;s numbers sit next to every set, and new records are spotted the moment you log them.</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-set">
          <span className="lp-set-n">1</span>
          <span style={{ fontSize: 13 }}>
            Bench press
            <small style={{ display: "block", color: "var(--lp-muted)" }}>Last time: 60 kg × 10</small>
          </span>
          {done ? (
            <motion.span className="lp-chip lp-chip-good" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING}>
              <Check size={12} aria-hidden /> 62.5 × 10
            </motion.span>
          ) : (
            <button type="button" className="lp-mini lp-mini-accent" onClick={() => setDone(true)}>
              Log 62.5 × 10
            </button>
          )}
        </div>
        <div style={{ minHeight: 52 }} aria-live="polite">
          <AnimatePresence>
            {done && (
              <motion.div initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={SPRING} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span className="lp-pr">
                  <Trophy size={15} aria-hidden /> New estimated 1RM PR
                </span>
                <button type="button" className="lp-mini" onClick={() => setDone(false)} aria-label="Try again" style={{ marginTop: 14, minHeight: 34 }}>
                  <RotateCcw size={14} aria-hidden />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </SpotCard>
  );
}

/* ---------------- 6. six-digit codes ---------------- */

const CODE_COPY: Record<"coach" | "gym" | "client", { title: string; body: string; nodes: [string, string, string] }> = {
  coach: { title: "Linked in seconds with 6-digit codes.", body: "Coaches join a gym with the gym's code. Clients join their coach with the coach's code. No invites to chase.", nodes: ["Gym", "Coaches", "Clients"] },
  gym: { title: "Your coaches join with your gym code.", body: "Share one six-digit code. Coaches type it, you approve them, and their schedules and clients' first names come into your view.", nodes: ["Your gym", "Coaches", "Their clients"] },
  client: { title: "Join your coach with their code.", body: "Your coach gives you a six-digit code. Type it when you sign up and you're linked: their workouts, your bookings, one place.", nodes: ["Your coach", "Code", "You"] },
};

function CodesCard({ variant }: { variant: "coach" | "gym" | "client" }) {
  const cc = CODE_COPY[variant];
  const code = (variant === "gym" ? "302118" : "849201").split("");
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? 6 : 0);
  const [replay, setReplay] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { once: true, amount: 0.5 });
  useEffect(() => {
    if (reduce || !inView) return;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      setShown(n);
      if (n >= 6) clearInterval(t);
    }, 140);
    return () => clearInterval(t);
  }, [reduce, replay, inView]);
  const linked = shown >= 6;
  return (
    <SpotCard className="lp-card">
      <h3>{cc.title}</h3>
      <p>{cc.body}</p>
      <div className="lp-widget">
        <Sample />
        <div className="lp-code" ref={box} aria-label={`Code ${code.join(" ")}`}>
          {code.map((d, k) => (
            <motion.span key={`${replay}-${k}`} initial={reduce ? false : { opacity: 0, y: -10, scale: 0.8 }} animate={k < shown ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0.25 }} transition={SPRING}>
              {k < shown ? d : "•"}
            </motion.span>
          ))}
        </div>
        <div className="lp-net" aria-hidden>
          <div className="lp-node">
            <b>
              <Building2 size={18} />
            </b>
            {cc.nodes[0]}
          </div>
          <span className="lp-link">{linked && <i />}</span>
          <div className="lp-node">
            <b>
              <User size={18} />
            </b>
            {cc.nodes[1]}
          </div>
          <span className="lp-link">{linked && <i style={{ animationDelay: "0.6s" }} />}</span>
          <div className="lp-node">
            <b>
              <Users size={18} />
            </b>
            {cc.nodes[2]}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 14 }}>
          <AnimatePresence mode="wait">
            {linked ? (
              <motion.span key="ok" className="lp-chip lp-chip-good" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                <Check size={12} aria-hidden /> Linked
              </motion.span>
            ) : (
              <motion.span key="wait" className="lp-chip" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                Typing the code…
              </motion.span>
            )}
          </AnimatePresence>
          {linked && !reduce && (
            <button
              type="button"
              className="lp-mini"
              style={{ marginLeft: 8, minHeight: 28 }}
              onClick={() => {
                setShown(0);
                setReplay((n) => n + 1);
              }}
              aria-label="Play again"
            >
              <RotateCcw size={13} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </SpotCard>
  );
}
