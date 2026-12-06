import type { Metadata } from "next";
import Link from "next/link";
import { OpenHelpButton } from "@/components/help/OpenHelpButton";
import { LEGAL_CONTACT } from "@/components/signup/LegalPage";
import { SupportForm } from "@/components/support/SupportForm";

export const metadata: Metadata = { title: "Support" };

/** Public support page: a support question or feedback form (the App Store and Google Play both ask for a support URL), plus quick answers. */
export default function SupportPage() {
  return (
    <div className="pt-safe pb-safe mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <Link href="/" className="mb-6 inline-flex min-h-11 items-center text-sm font-semibold text-accent">
        ← Back to CoachFlow
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">CoachFlow support</h1>
      <p className="mt-2 text-sm text-muted">Stuck, found a bug, or want to tell us something? We read every message and usually reply within two working days.</p>

      <div className="mt-6">
        <SupportForm />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-5 text-sm">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">Want a quick answer?</h2>
          <p className="mt-1 text-muted">Our help assistant can answer &ldquo;how do I…?&rdquo; questions and take you to the right page.</p>
        </div>
        <OpenHelpButton />
      </div>

      <div className="mt-4 space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
        <h2 className="text-lg font-bold text-ink">Common questions</h2>
        <p>
          <strong className="text-ink">I forgot my password.</strong> On the sign-in screen tap Forgot password and we email you a link.
        </p>
        <p>
          <strong className="text-ink">I did not get the confirmation email.</strong> Check your spam folder, then sign in and ask for a new one.
        </p>
        <p>
          <strong className="text-ink">I have no signal in the gym.</strong> Open the app anyway: your plan and logging work offline and everything sends when you are back online.
        </p>
        <p>
          <strong className="text-ink">How do I delete my account?</strong> See{" "}
          <Link className="font-semibold text-accent" href="/delete-account">
            how to delete your account
          </Link>
          .
        </p>
        <p>
          <strong className="text-ink">What do you do with my information?</strong> Read our{" "}
          <Link className="font-semibold text-accent" href="/privacy">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link className="font-semibold text-accent" href="/terms">
            Terms
          </Link>
          .
        </p>
        <p>
          Prefer email? Write to{" "}
          <a className="font-semibold text-accent" href={`mailto:${LEGAL_CONTACT}?subject=CoachFlow%20support`}>
            {LEGAL_CONTACT}
          </a>{" "}
          with your username (never your password), what you were doing and what went wrong.
        </p>
      </div>
    </div>
  );
}
