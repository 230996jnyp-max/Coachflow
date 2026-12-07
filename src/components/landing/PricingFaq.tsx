"use client";

import { Check, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { AI_PLAN_CENTS } from "@/lib/aiPlan";
import { TIERS, TRIAL_DAYS, tierFor } from "@/lib/billing";
import { GYM_GRACE_DAYS, GYM_PRICE_CENTS, GYM_SMALL_MAX_COACHES } from "@/lib/gymBilling";
import { VOICE_PLAN_CENTS } from "@/lib/voicePlan";
import { COPY, type Aud } from "./audiences";
import { EASE, Reveal, SectionHead, SPRING, SpotCard } from "./ui";

type Who = Aud;
const dollars = (cents: number) => `S$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

const WHO: { id: Who; label: string }[] = [
  { id: "solo", label: "Training solo" },
  { id: "client", label: "Clients" },
  { id: "coach", label: "Coaches" },
  { id: "gym", label: "Gyms" },
];

/** What it costs. Every number comes from the same rules the billing code charges with, so this can't drift. */
export function Pricing({ aud }: { aud: Aud }) {
  const [picked, setPicked] = useState<{ for: Aud; who: Who } | null>(null);
  // Opens on the visitor's own version; resets when they switch version at the top.
  const who = picked && picked.for === aud ? picked.who : aud;
  const setWho = (w: Who) => setPicked({ for: aud, who: w });
  return (
    <section className="lp-section" id="pricing" aria-labelledby="lp-price" style={{ paddingBottom: 40 }}>
      <div className="lp-wrap">
        <SectionHead id="lp-price" eyebrow="Pricing" title="Simple prices. No surprises." sub="In Singapore dollars. You always see the price before anything is charged. A coach's clients never pay CoachFlow." center />
        <div style={{ textAlign: "center" }}>
          <div className="lp-seg" role="tablist" aria-label="Pricing for">
            {WHO.map((w) => (
              <button key={w.id} type="button" role="tab" aria-selected={who === w.id} aria-controls="lp-price-panel" id={`lp-price-${w.id}`} className="lp-tab" onClick={() => setWho(w.id)}>
                {who === w.id && <motion.span layoutId="lp-price-pill" className="lp-tab-pill" transition={SPRING} />}
                {w.label}
              </button>
            ))}
          </div>
        </div>
        <div id="lp-price-panel" role="tabpanel" aria-labelledby={`lp-price-${who}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={who} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: EASE }}>
              {who === "coach" ? <CoachPrice /> : who === "gym" ? <GymPrice /> : who === "client" ? <ClientPrice /> : <SoloPrice />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <SpotCard as="ul" className="lp-price-list">
      {items.map((t) => (
        <li key={t}>
          <span aria-hidden>
            <Check size={16} />
          </span>
          <span>{t}</span>
        </li>
      ))}
    </SpotCard>
  );
}

function CoachPrice() {
  const [clients, setClients] = useState(12);
  const top = TIERS[TIERS.length - 2].upTo;
  return (
    <div className="lp-price">
      <SpotCard className="lp-price-main">
        <label htmlFor="lp-range-coach" style={{ color: "var(--lp-muted)", fontSize: 14 }}>
          Active clients: <b style={{ color: "var(--lp-ink)" }}>{clients}</b>
        </label>
        <input id="lp-range-coach" className="lp-range" type="range" min={1} max={60} value={clients} onChange={(e) => setClients(Number(e.target.value))} />
        <div className="lp-price-big" aria-live="polite">
          {dollars(tierFor(clients))}
          <small>a month</small>
        </div>
        <p className="lp-foot-note">
          {dollars(TIERS[0].cents)} up to {TIERS[0].upTo} clients, then a little more for every further {TIERS[1].upTo - TIERS[0].upTo}, and a flat {dollars(TIERS[TIERS.length - 1].cents)} from {top + 1} clients.
        </p>
        <Link href="/signup?role=coach" className="lp-btn lp-btn-primary" style={{ marginTop: 20 }}>
          Start {TRIAL_DAYS} days free
        </Link>
      </SpotCard>
      <List
        items={[
          `${TRIAL_DAYS} days free, no card`,
          "Bookings, programs, Autopilot, payments, nutrition and the AI tools are all included",
          "Only clients who are active count",
          "CoachFlow takes no cut of what your clients pay you",
          `Optional: ask the voice assistant in your own words for ${dollars(VOICE_PLAN_CENTS.COACH)} a month`,
        ]}
      />
    </div>
  );
}

function GymPrice() {
  const [coaches, setCoaches] = useState(6);
  const small = coaches <= GYM_SMALL_MAX_COACHES;
  return (
    <div className="lp-price">
      <SpotCard className="lp-price-main">
        <label htmlFor="lp-range-gym" style={{ color: "var(--lp-muted)", fontSize: 14 }}>
          Coaches in your gym: <b style={{ color: "var(--lp-ink)" }}>{coaches}</b>
        </label>
        <input id="lp-range-gym" className="lp-range" type="range" min={1} max={15} value={coaches} onChange={(e) => setCoaches(Number(e.target.value))} />
        <div className="lp-price-big" aria-live="polite">
          {small ? (
            <>
              {dollars(GYM_PRICE_CENTS)}
              <small>a month, flat</small>
            </>
          ) : (
            <>
              Custom<small>price, agreed with you</small>
            </>
          )}
        </div>
        <p className="lp-foot-note">One flat price for up to {GYM_SMALL_MAX_COACHES} coaches, however many clients they have. A bigger gym asks us for a custom price.</p>
        <Link href="/signup?role=gym" className="lp-btn lp-btn-primary" style={{ marginTop: 20 }}>
          Set up your gym free
        </Link>
      </SpotCard>
      <List
        items={[
          `${TRIAL_DAYS} days free to set up`,
          "Covers every coach and your gym's admins",
          "Coaches never pay their own subscription",
          `If a payment fails you get ${GYM_GRACE_DAYS} days to fix it, and nothing is deleted`,
          `Optional: the voice assistant in your own words for the whole gym, ${dollars(VOICE_PLAN_CENTS.GYM)} a month`,
        ]}
      />
    </div>
  );
}

function SoloPrice() {
  return (
    <div className="lp-price">
      <SpotCard className="lp-price-main">
        <span style={{ color: "var(--lp-muted)", fontSize: 14 }}>Training on your own</span>
        <div className="lp-price-big">
          Free<small>to log, track and train</small>
        </div>
        <p className="lp-foot-note">Workouts, progress, records, food and your sports cost nothing. Pay only for the extras you choose.</p>
        <Link href="/signup?role=personal" className="lp-btn lp-btn-primary" style={{ marginTop: 20 }}>
          Start training free
        </Link>
      </SpotCard>
      <List
        items={[
          `The AI trainer, optional: ${dollars(AI_PLAN_CENTS.TRAINER)} a month. A new plan every week that adapts to what you log`,
          "The AI assistant is included with it: ask in your own words",
          "No free trial, no lock-in: cancel any time",
          "Got a coach? Add their code and your history comes with you",
        ]}
      />
    </div>
  );
}

function ClientPrice() {
  return (
    <div className="lp-price">
      <SpotCard className="lp-price-main">
        <span style={{ color: "var(--lp-muted)", fontSize: 14 }}>A coach&apos;s client</span>
        <div className="lp-price-big">
          Free<small>for you</small>
        </div>
        <p className="lp-foot-note">Your coach&apos;s subscription covers you. Your coach sets their own packages and prices for the coaching itself.</p>
        <Link href="/signup?role=client" className="lp-btn lp-btn-primary" style={{ marginTop: 20 }}>
          Join with your coach&apos;s code
        </Link>
      </SpotCard>
      <List items={["Book sessions and classes with your coach", "Follow the workouts your coach sets and log every set", "See your sessions and class credits left", "Track your progress, records and food"]} />
    </div>
  );
}

/* ---------------- FAQ ---------------- */

export function Faq({ aud }: { aud: Aud }) {
  const items = COPY[aud].faq;
  return (
    <section className="lp-section" id="faq" aria-labelledby="lp-faq" style={{ paddingTop: 40 }}>
      <div className="lp-wrap">
        <SectionHead id="lp-faq" eyebrow="Questions" title="Good to know." />
        <div className="lp-faq" key={aud}>
          {items.map((f, i) => (
            <Reveal key={f.q} delay={Math.min(i, 4) * 0.03}>
              <details>
                <summary>
                  {f.q}
                  <Plus size={18} aria-hidden />
                </summary>
                <p>{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
