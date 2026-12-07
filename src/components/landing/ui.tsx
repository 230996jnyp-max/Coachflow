"use client";

import { motion } from "motion/react";
import { useCallback, type ElementType, type ReactNode } from "react";

/** Fast, springy easing used across the page (Raycast-quick, never floaty). */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const;

/** Fades and lifts its children in once, when a fifth of it is on screen. Reduced motion: shown as is (MotionConfig handles it). */
export function Reveal({ children, delay = 0, className, as = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" | "section" }) {
  const M = as === "li" ? motion.li : as === "section" ? motion.section : motion.div;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 28, scale: 0.985, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

/** A card with the cursor-following border spotlight (the light is drawn in CSS from --mx / --my). */
export function SpotCard({ children, className = "", as: Tag = "div", ...rest }: { children: ReactNode; className?: string; as?: ElementType } & Record<string, unknown>) {
  const onMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, []);
  return (
    <Tag className={`lp-spot ${className}`} onPointerMove={onMove} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionHead({ eyebrow, title, sub, center = false, id }: { eyebrow: string; title: ReactNode; sub?: ReactNode; center?: boolean; id?: string }) {
  return (
    <Reveal className={center ? "lp-center" : undefined}>
      <span className="lp-eyebrow">{eyebrow}</span>
      <h2 className={`lp-h2 lp-grad ${center ? "lp-center" : ""}`} id={id}>
        {title}
      </h2>
      {sub && <p className={`lp-sub ${center ? "lp-center" : ""}`}>{sub}</p>}
    </Reveal>
  );
}

/** A small "Sample" tag so nobody mistakes a demo widget for their own data. */
export const Sample = () => <span className="lp-sample">Sample</span>;
