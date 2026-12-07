"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AUDS, COPY, type Aud, type PreviewTab } from "./audiences";
import { POPS, Preview } from "./Previews";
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
            <motion.div
              key={aud}
              initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
              transition={{ duration: 0.32, ease: EASE }}
            >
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

/**
 * The CoachFlow window. It starts tilted back and swings up toward you as you scroll to it, follows the cursor a little on a mouse,
 * and small cards for the open tab pop out of its corners at different depths. Flat and still with reduced motion.
 */
function ProductWindow({ tabs }: { tabs: { id: PreviewTab; label: string }[] }) {
  const [tab, setTab] = useState<PreviewTab>(tabs[0].id);
  const reduce = !!useReducedMotion();
  const [fine, setFine] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  // Scroll: from tilted back and a little smaller to flat and full size.
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 35%"] });
  const scrollTilt = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const scale = useSpring(useTransform(scrollYProgress, [0, 1], [0.9, 1]), { stiffness: 120, damping: 22 });

  // Cursor: a few degrees either way, sprung so it glides.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const cx = useSpring(useTransform(py, [-0.5, 0.5], [4, -4]), { stiffness: 120, damping: 18 });
  const cy = useSpring(useTransform(px, [-0.5, 0.5], [-6, 6]), { stiffness: 120, damping: 18 });
  const tiltX = useSpring(scrollTilt, { stiffness: 120, damping: 24 });
  const rotateX = useTransform([tiltX, cx], ([a, b]) => (a as number) + (b as number));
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
    <motion.div ref={stage} className="lp-stage" onPointerMove={onMove} onPointerLeave={onLeave} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.15 }}>
      <motion.div className="lp-window" style={reduce ? undefined : { rotateX, rotateY: tilt ? cy : 0, scale }}>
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
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <Preview id={tab} />
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
      <AnimatePresence mode="wait">
        <PopCards key={tab} tab={tab} px={px} py={py} reduce={reduce} />
      </AnimatePresence>
    </motion.div>
  );
}

/** The cards that pop out of the window's corners. Each sits at its own depth, so they drift at different speeds with the cursor. */
function PopCards({ tab, px, py, reduce }: { tab: PreviewTab; px: MotionValue<number>; py: MotionValue<number>; reduce: boolean }) {
  return (
    <div className="lp-pops" aria-hidden>
      {POPS[tab].map((p, i) => (
        <PopCard key={p.title} {...p} i={i} px={px} py={py} reduce={reduce} />
      ))}
    </div>
  );
}

function PopCard({ pos, icon, title, sub, tone, i, px, py, reduce }: (typeof POPS)[PreviewTab][number] & { i: number; px: MotionValue<number>; py: MotionValue<number>; reduce: boolean }) {
  const depth = i === 0 ? 26 : 16;
  const x = useSpring(useTransform(px, [-0.5, 0.5], [-depth, depth]), { stiffness: 90, damping: 16 });
  const y = useSpring(useTransform(py, [-0.5, 0.5], [-depth * 0.7, depth * 0.7]), { stiffness: 90, damping: 16 });
  return (
    <motion.div className={`lp-pop lp-pop-${pos}`} style={reduce ? undefined : { x, y }}>
      <motion.div
        className={`lp-pop-card ${tone ? `lp-pop-${tone}` : ""}`}
        initial={reduce ? false : { opacity: 0, scale: 0.6, y: 16, rotate: pos.endsWith("r") ? 6 : -6 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 8, transition: { duration: 0.15 } }}
        transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.5 + i * 0.14 }}
      >
        <motion.div
          className="lp-pop-in"
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={reduce ? undefined : { duration: 4 + i * 1.3, repeat: Infinity, ease: "easeInOut", delay: 1 + i * 0.4 }}
        >
          <span className="lp-pop-icon">{icon}</span>
          <span>
            <b>{title}</b>
            <small>{sub}</small>
          </span>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
