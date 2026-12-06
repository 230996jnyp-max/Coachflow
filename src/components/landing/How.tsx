"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { COPY, type Aud } from "./audiences";
import { Reveal, SectionHead, SpotCard } from "./ui";

/** Three steps and four numbers for each version. The numbers come from the app's own rules, so they can't drift. */
export function How({ aud }: { aud: Aud }) {
  const c = COPY[aud];
  return (
    <section className="lp-section" id="how" aria-labelledby="lp-how">
      <div className="lp-wrap">
        <SectionHead id="lp-how" eyebrow="How it works" title="Up and running in three steps." center />
        <ol className="lp-steps" style={{ listStyle: "none", padding: 0 }} key={aud}>
          {c.steps.map((s, i) => (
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
          <dl className="lp-stats" style={{ margin: "40px 0 0" }} key={aud}>
            {c.stats.map((s) => (
              <div className="lp-stat" key={s.label}>
                <dt style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{s.label}</dt>
                <dd style={{ margin: 0 }}>
                  <b>
                    {s.prefix}
                    <CountUp to={s.n} />
                    {s.suffix}
                  </b>
                  <span className="lp-stat-label" aria-hidden>
                    {s.label}
                  </span>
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
    if (reduce || to === 0) {
      const t = setTimeout(() => setV(to), 0);
      return () => clearTimeout(t);
    }
    const c = animate(0, to, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [inView, reduce, to]);
  return <span ref={ref}>{v}</span>;
}
