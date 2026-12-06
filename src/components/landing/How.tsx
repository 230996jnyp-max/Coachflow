"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TRIAL_DAYS } from "@/lib/billing";
import { CORE_SPORTS } from "@/lib/sports";
import { Reveal, SectionHead, SpotCard } from "./ui";

const STEPS = [
  { head: "Create your account and pick how you'll use it", body: "Train on your own, join your coach, coach clients, or run a gym. It takes a minute and needs no card." },
  { head: "Choose your sports, or enter a 6-digit code", body: "Pick the sports you train or coach, or type your coach's or gym's code to link up straight away." },
  { head: "Train, book and beat last week", body: "Log sets in any sport, book sessions, and watch your progress and records build up." },
];

/** Every number here comes from the app's own rules, so it can't drift from what CoachFlow does. */
const STATS: { n: number; suffix?: string; label: string }[] = [
  { n: CORE_SPORTS.length, label: "Sports built in, plus any you add" },
  { n: 4, label: "Ways to use it: solo, client, coach, gym" },
  { n: 3, label: "Themes: Black, White and Navy" },
  { n: TRIAL_DAYS, label: "Days free for coaches and gyms" },
];

export function How() {
  return (
    <section className="lp-section" id="how" aria-labelledby="lp-how">
      <div className="lp-wrap">
        <SectionHead id="lp-how" eyebrow="How it works" title="Up and running in three steps." center />
        <ol className="lp-steps" style={{ listStyle: "none", padding: 0 }}>
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.head} delay={i * 0.08}>
              <SpotCard className="lp-step" style={{ height: "100%" }}>
                <span className="lp-step-n" aria-hidden>
                  {i + 1}
                </span>
                <h3>{s.head}</h3>
                <p>{s.body}</p>
              </SpotCard>
            </Reveal>
          ))}
        </ol>
        <Reveal>
          <dl className="lp-stats" style={{ margin: "40px 0 0" }}>
            {STATS.map((s) => (
              <div className="lp-stat" key={s.label}>
                <dt className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {s.label}
                </dt>
                <dd style={{ margin: 0 }}>
                  <b>
                    <CountUp to={s.n} />
                    {s.suffix}
                  </b>
                  <span className="lp-stat-label" aria-hidden>{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      const t = setTimeout(() => setV(to), 0);
      return () => clearTimeout(t);
    }
    const c = animate(0, to, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [inView, reduce, to]);
  return <span ref={ref}>{v}</span>;
}
