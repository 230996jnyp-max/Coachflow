"use client";

import { ArrowRight, Zap } from "lucide-react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TRIAL_DAYS } from "@/lib/billing";
import { SUPPORT_EMAIL } from "@/lib/support";
import { Bento } from "./Bento";
import { Hero } from "./Hero";
import { How } from "./How";
import { Faq, Pricing } from "./PricingFaq";
import { Roles } from "./Roles";
import { Reveal } from "./ui";
import "./landing.css";

/**
 * The page logged-out visitors see on "/". Dark (Obsidian) only for now; every colour is a CSS variable in landing.css so White and
 * Navy can be added later. Motion follows the visitor's reduced-motion setting (MotionConfig "user") and the CSS does the same.
 */
export function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="lp">
        <a href="#lp-main" className="lp-skip">
          Skip to content
        </a>
        <Nav />
        <main id="lp-main">
          <Hero />
          <Roles />
          <Bento />
          <How />
          <Pricing />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="lp-nav" data-scrolled={scrolled}>
      <div className="lp-wrap lp-nav-in">
        <Link href="/" className="lp-logo" aria-label="CoachFlow home">
          <span className="lp-logo-mark" aria-hidden>
            <Zap size={16} color="#fff" fill="#fff" />
          </span>
          CoachFlow
        </Link>
        <nav className="lp-nav-links" aria-label="Sections">
          <a href="#features">Features</a>
          <a href="#who">Who it&apos;s for</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <div className="lp-nav-cta">
          <Link href="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
            Sign in
          </Link>
          <Link href="/signup" className="lp-btn lp-btn-primary lp-btn-sm" aria-label="Get started free">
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

function FinalCta() {
  return (
    <section className="lp-section" aria-labelledby="lp-final">
      <div className="lp-wrap">
        <Reveal>
          <div className="lp-final">
            <h2 id="lp-final" className="lp-h2 lp-grad lp-center">
              Ready to upgrade how you coach and train?
            </h2>
            <p className="lp-sub lp-center">Free to train on your own. {TRIAL_DAYS} days free for coaches and gyms. No card needed.</p>
            <div className="lp-cta-row">
              <Link href="/signup" className="lp-btn lp-btn-primary lp-btn-lg">
                Create your free account <ArrowRight size={18} aria-hidden />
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
          <Zap size={14} color="#fff" fill="#fff" />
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
