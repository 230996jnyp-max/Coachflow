"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AUDS, COPY, type Aud, type PreviewTab } from "./audiences";
import { Preview } from "./Previews";
import { EASE, SPRING } from "./ui";

/** The top of the page: who you are (the switcher), the headline for that person, and a live window of their side of the app. */
export function Hero({ aud, onAud }: { aud: Aud; onAud: (a: Aud) => void }) {
  const c = COPY[aud];
  const reduce = useReducedMotion();
  const words = c.headline.split(" ");
  return (
    <section className="lp-hero" aria-labelledby="lp-h1">
      <div className="lp-hero-glow" aria-hidden />
      <div className="lp-wrap">
        <div className="lp-hero-copy">
          <div className="lp-seg lp-aud" role="tablist" aria-label="Who are you?">
            {AUDS.map((a) => (
              <button key={a} type="button" role="tab" aria-selected={aud === a} className="lp-tab" onClick={() => onAud(a)}>
                {aud === a && <motion.span layoutId="lp-aud-pill" className="lp-tab-pill" transition={SPRING} />}
                {COPY[a].tab}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={aud} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <div style={{ marginTop: 22 }}>
                <span className="lp-pill">{c.badge}</span>
              </div>
              <h1 id="lp-h1" className="lp-h1 lp-grad" aria-label={c.headline}>
                {words.map((w, i) => (
                  <motion.span
                    key={i}
                    className="lp-word"
                    aria-hidden
                    initial={reduce ? false : { opacity: 0, y: "0.35em", filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.2, ease: EASE, delay: 0.03 + i * 0.035 }}
                  >
                    {w}
                    {i < words.length - 1 ? " " : ""}
                  </motion.span>
                ))}
              </h1>
              <motion.p className="lp-lede" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE, delay: 0.2 }}>
                {c.lede}
              </motion.p>
              <motion.div className="lp-cta-row" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE, delay: 0.28 }}>
                <Link href={c.cta.href} className="lp-btn lp-btn-primary lp-btn-lg">
                  {c.cta.label} <ArrowRight size={18} aria-hidden />
                </Link>
                <a href={c.second.href} className="lp-btn lp-btn-ghost lp-btn-lg">
                  {c.second.label}
                </a>
              </motion.div>
              <p className="lp-micro">{c.micro}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <ProductWindow tabs={c.preview} key={aud} />
      </div>
    </section>
  );
}

/** The tilted CoachFlow window. Follows the cursor a little on a mouse; flat on touch screens and with reduced motion. */
function ProductWindow({ tabs }: { tabs: { id: PreviewTab; label: string }[] }) {
  const [tab, setTab] = useState<PreviewTab>(tabs[0].id);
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
    <motion.div ref={stage} className="lp-stage" onPointerMove={onMove} onPointerLeave={onLeave} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}>
      <motion.div className="lp-window" style={tilt ? { rotateX: rx, rotateY: ry } : { rotateX: reduce ? 0 : 6 }}>
        <div className="lp-window-bar">
          <span className="lp-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <div className="lp-tabs" role="tablist" aria-label="CoachFlow preview">
            {tabs.map((t) => (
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
              <Preview id={tab} />
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}
