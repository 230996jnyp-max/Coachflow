"use client";

import { ArrowRight, Building2, CalendarCheck, Camera, ClipboardPaste, Clock3, Dumbbell, Eye, Hash, Layers, Library, Palette, Sparkles, Timer, Users } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AUDS, COPY as AUD_COPY, type Aud } from "./audiences";
import { EASE, Reveal, SectionHead, SpotCard } from "./ui";

type Role = Aud;

const COPY: Record<Role, { title: string; lede: string; signup: string; cta: string; points: { icon: ReactNode; head: string; body: string }[] }> = {
  coach: {
    title: "Everything a personal trainer needs, in one place.",
    lede: "Clients, classes, bookings and payments in one place, and you see exactly what each client logs.",
    signup: "/signup?role=coach",
    cta: "Start your 30 free days",
    points: [
      { icon: <Hash size={16} />, head: "Your own 6-digit coach code", body: "Clients type it once and they're linked to you, with their history." },
      { icon: <Clock3 size={16} />, head: "A schedule that knows your gyms", body: "Travel time between different gyms is kept free, so nobody books you into an impossible gap." },
      { icon: <ClipboardPaste size={16} />, head: "Paste messy notes, get workouts", body: "Notes from WhatsApp, your phone or a photo are read by AI and turned into structured workouts." },
      { icon: <Eye size={16} />, head: "Coach's Eye before every session", body: "Focus, injuries, credits and the last workout on one card you can read in a minute." },
    ],
  },
  gym: {
    title: "Your team, your schedule, your numbers.",
    lede: "Your coaches, classes and figures in one place. One flat price covers the whole team.",
    signup: "/signup?role=gym",
    cta: "Set up your gym free",
    points: [
      { icon: <Building2 size={16} />, head: "A 6-digit gym code", body: "Coaches join your gym with it and you approve them. They keep their clients if they leave." },
      { icon: <Palette size={16} />, head: "Your gym's branding", body: "Your gym's logo on your coaches' profiles and on their clients' screens." },
      { icon: <CalendarCheck size={16} />, head: "One schedule for every coach", body: "Sessions and classes across the team, with a client's first name only." },
      { icon: <Clock3 size={16} />, head: "Hours per coach for payroll", body: "Completed sessions and classes per coach for any month, ready as a CSV." },
    ],
  },
  client: {
    title: "Your coach, in your pocket.",
    lede: "Book with your coach, log what you did and watch it add up. Your coach's subscription covers you.",
    signup: "/signup?role=client",
    cta: "Join with your coach's code",
    points: [
      { icon: <CalendarCheck size={16} />, head: "Book in a tap", body: "See your coach's open times, book one and add it to your calendar with reminders." },
      { icon: <Layers size={16} />, head: "One-to-one and group credits", body: "Always know how many sessions and class credits you have left." },
      { icon: <Timer size={16} />, head: "Rest timer while you log", body: "It starts when you tick a set, so you never guess the rest." },
      { icon: <Camera size={16} />, head: "Progress photos, kept private", body: "Side by side over time, seen only by you and your coach." },
    ],
  },
  solo: {
    title: "Train smarter. Beat last week.",
    lede: "Free to log, track and train on your own. No bookings or credits in your way.",
    signup: "/signup?role=personal",
    cta: "Start training free",
    points: [
      { icon: <Dumbbell size={16} />, head: "A clean workspace for you", body: "Workouts, progress, food and your sports. Nothing about bookings or packages." },
      { icon: <Library size={16} />, head: "Drill libraries for your sports", body: "Each sport's library grows to about 300 drills, and you can add any other sport." },
      { icon: <Sparkles size={16} />, head: "An AI trainer (optional)", body: "A plan made for you each week that adjusts to how training went. S$30 a month, includes the AI assistant." },
      { icon: <Users size={16} />, head: "Your routines, and a coach later", body: "Save your own routines. Add a coach with their code any time and your history comes with you." },
    ],
  },
};

const EYEBROW: Record<Role, string> = { coach: "For coaches", gym: "For gyms and academies", client: "For clients", solo: "For training solo" };

/** The spotlight for coaches, gyms and clients: what they get, next to a sample of their screen. (Solo has the AI trainer builder.) */
export function RoleSpotlight({ role }: { role: Role }) {
  const c = COPY[role];
  return (
    <section className="lp-section" id="spotlight" aria-labelledby="lp-who">
      <div className="lp-wrap">
        <SectionHead id="lp-who" eyebrow={EYEBROW[role]} title={c.title} sub={c.lede} />
        <div className="lp-roles">
          <SpotCard className="lp-roles-copy">
            <ul className="lp-points">
              {c.points.map((p, i) => (
                <motion.li key={p.head} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.3, ease: EASE, delay: 0.05 * i }}>
                  <span aria-hidden>{p.icon}</span>
                  <span>
                    <b>{p.head}</b>
                    <small>{p.body}</small>
                  </span>
                </motion.li>
              ))}
            </ul>
            <Link href={c.signup} className="lp-btn lp-btn-primary" style={{ marginTop: 24 }}>
              {c.cta}
            </Link>
          </SpotCard>
          <Reveal>
            <SpotCard className="lp-roles-shot" aria-hidden style={{ height: "100%" }}>
              <RoleShot role={role} />
            </SpotCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Near the bottom: the other three ways in, each switching the whole page to that version. */
export function Everyone({ aud, onAud }: { aud: Aud; onAud: (a: Aud) => void }) {
  const others = AUDS.filter((a) => a !== aud);
  return (
    <section className="lp-section" aria-labelledby="lp-everyone" style={{ paddingTop: 40 }}>
      <div className="lp-wrap">
        <SectionHead id="lp-everyone" eyebrow="Who it's for" title="One app for everyone around your training." center />
        <div className="lp-everyone">
          {others.map((a, i) => (
            <Reveal key={a} delay={i * 0.06}>
              <SpotCard
                as="button"
                type="button"
                className="lp-everyone-card"
                onClick={() => {
                  onAud(a);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <b>{AUD_COPY[a].card.title}</b>
                <small>{AUD_COPY[a].card.body}</small>
                <span className="lp-everyone-go">
                  See CoachFlow for you <ArrowRight size={14} aria-hidden />
                </span>
              </SpotCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** A cropped, sample view of the app for each role. */
function RoleShot({ role }: { role: Role }) {
  if (role === "coach")
    return (
      <div>
        <div className="lp-ui-title">
          <b>Today</b>
          <span className="lp-chip">Coach code 849 201</span>
        </div>
        <div className="lp-row">
          <span>
            Coach&apos;s Eye · Sarah T.
            <small>Focus: hip hinge · Watch: left knee · 6 credits</small>
          </span>
          <span className="lp-chip lp-chip-accent">7:00</span>
        </div>
        <div className="lp-row">
          <span>
            Ben L.
            <small>Last: upper body, 3 days ago</small>
          </span>
          <span className="lp-chip lp-chip-accent">8:00</span>
        </div>
        <div className="lp-row">
          <span>
            Travel time kept free
            <small>Sengkang → Tampines</small>
          </span>
          <span className="lp-chip lp-chip-warn">9:00</span>
        </div>
        <div className="lp-row">
          <span>
            Group HIIT
            <small>8 of 10 spots · 2 waiting</small>
          </span>
          <span className="lp-chip lp-chip-accent">9:45</span>
        </div>
      </div>
    );
  if (role === "gym")
    return (
      <div>
        <div className="lp-ui-title">
          <b>Northside Strength</b>
          <span className="lp-chip">Gym code 302 118</span>
        </div>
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
        <div className="lp-row" style={{ marginTop: 12 }}>
          <span>
            This month
            <small>Hours ready for payroll</small>
          </span>
          <span className="lp-chip lp-chip-good">Download CSV</span>
        </div>
      </div>
    );
  if (role === "client")
    return (
      <div>
        <div className="lp-ui-title">
          <b>Book with Coach Aisha</b>
          <span className="lp-chip lp-chip-good">5 PT · 3 class credits</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {["Mon 7:00", "Tue 18:00", "Wed 7:00", "Thu 19:00", "Fri 7:00", "Sat 9:00"].map((t, i) => (
            <div key={t} className={`lp-block ${i === 1 ? "lp-block-blue" : ""}`} style={{ textAlign: "center" }}>
              {t}
              <small>{i === 1 ? "Booked" : "Open"}</small>
            </div>
          ))}
        </div>
        <div className="lp-row" style={{ marginTop: 12 }}>
          <span>
            Rest timer
            <small>Starts when you tick a set</small>
          </span>
          <span className="lp-chip lp-chip-accent">1:12</span>
        </div>
      </div>
    );
  return (
    <div>
      <div className="lp-ui-title">
        <b>This week · AI trainer</b>
        <span className="lp-chip lp-chip-accent">Week 3</span>
      </div>
      {[
        ["Mon", "Lower body strength", true],
        ["Wed", "Upper body + core", true],
        ["Fri", "Conditioning, 30 min", false],
      ].map(([d, w, done]) => (
        <div className="lp-row" key={d as string}>
          <span>
            {w}
            <small>{d}</small>
          </span>
          {done ? <span className="lp-chip lp-chip-good">Done</span> : <span className="lp-chip">Next</span>}
        </div>
      ))}
      <div className="lp-row">
        <span>
          Drill library · Boxing
          <small>Grows to about 300 drills</small>
        </span>
        <span className="lp-chip">Browse</span>
      </div>
    </div>
  );
}
