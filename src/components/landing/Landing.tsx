"use client";

import { ArrowRight, Zap } from "lucide-react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ThemeMenu } from "@/components/ThemeSwitcher";
import { SUPPORT_EMAIL } from "@/lib/support";
import { COPY, isAud, type Aud } from "./audiences";
import { Bento } from "./Bento";
import { Hero } from "./Hero";
import { How } from "./How";
import { Faq, Pricing } from "./PricingFaq";
import { Everyone, RoleSpotlight } from "./Roles";
import { TrainerBuilder } from "./TrainerBuilder";
import { Reveal } from "./ui";
import "./landing.css";

/**
 * The page logged-out visitors see on "/", in four versions: training solo (the default, led by the AI trainer), a coach's client,
 * a coach, and a gym. The version is in the address (?for=solo | client | coach | gym) so each can be shared or used in marketing.
 * It follows the app's theme (Black, White or Navy, saved on the device; the palette button in the nav switches it): every colour is a
 * CSS variable in landing.css with one block per theme.
 */
export function Landing() {
  // The page only renders in the browser (app/page.tsx shows a splash until it knows nobody is signed in), so ?for= can be read
  // straight away and a shared link opens on the right version with no flash of another.
  const [aud, setAudState] = useState<Aud>(() => {
    if (typeof window === "undefined") return "solo";
    const v = new URLSearchParams(window.location.search).get("for");
    return isAud(v) ? v : "solo";
  });

  const setAud = useCallback((a: Aud) => {
    setAudState(a);
    const url = new URL(window.location.href);
    if (a === "solo") url.searchParams.delete("for");
    else url.searchParams.set("for", a);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="lp" data-aud={aud}>
        <a href="#lp-main" className="lp-skip">
          Skip to content
        </a>
        <Nav aud={aud} />
        <main id="lp-main">
          <Hero aud={aud} onAud={setAud} />
          {aud === "solo" ? <TrainerBuilder /> : <RoleSpotlight role={aud} key={aud} />}
          <Bento aud={aud} />
          <How aud={aud} />
          <Pricing aud={aud} />
          <Faq aud={aud} />
          <Everyone aud={aud} onAud={setAud} />
          <FinalCta aud={aud} />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}

function Nav({ aud }: { aud: Aud }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const c = COPY[aud];
  return (
    <header className="lp-nav" data-scrolled={scrolled}>
      <div className="lp-wrap lp-nav-in">
        <Link href="/" className="lp-logo" aria-label="CoachFlow home">
          <span className="lp-logo-mark" aria-hidden>
            <Zap size={16} fill="currentColor" />
          </span>
          CoachFlow
        </Link>
        <nav className="lp-nav-links" aria-label="Sections">
          <a href="#spotlight">{aud === "solo" ? "AI trainer" : "Overview"}</a>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">Questions</a>
        </nav>
        <div className="lp-nav-cta">
          <ThemeMenu className="lp-theme-btn" />
          <Link href="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
            Sign in
          </Link>
          <Link href={c.cta.href} className="lp-btn lp-btn-primary lp-btn-sm" aria-label="Get started free">
            <span className="lp-hide-xs">Get started free</span>
            <span aria-hidden className="lp-show-xs">
              <ArrowRight size={16} />
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function FinalCta({ aud }: { aud: Aud }) {
  const c = COPY[aud];
  return (
    <section className="lp-section" aria-labelledby="lp-final">
      <div className="lp-wrap">
        <Reveal>
          <div className="lp-final">
            <h2 id="lp-final" className="lp-h2 lp-grad lp-center">
              {c.final.head}
            </h2>
            <p className="lp-sub lp-center">{c.final.sub}</p>
            <div className="lp-cta-row">
              <Link href={c.cta.href} className="lp-btn lp-btn-primary lp-btn-lg">
                {c.cta.label} <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/login" className="lp-btn lp-btn-ghost lp-btn-lg">
                Sign in
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="lp-wrap lp-footer">
      <span className="lp-logo" style={{ color: "var(--lp-ink-2)" }}>
        <span className="lp-logo-mark" aria-hidden>
          <Zap size={14} fill="currentColor" />
        </span>
        CoachFlow
      </span>
      <nav aria-label="Footer">
        <Link href="/support">Support</Link>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/login">Sign in</Link>
      </nav>
    </footer>
  );
}
