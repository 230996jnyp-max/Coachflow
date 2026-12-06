import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_CONTACT, LEGAL_UPDATED } from "@/lib/legal";

export { LEGAL_CONTACT, LEGAL_UPDATED };

/**
 * A readable page for the Terms and the Privacy Policy. `draft` shows the "not reviewed by a lawyer" notice (the Privacy Policy still
 * has it; the Terms don't). `intro` is shown under the title, before the contents.
 */
export function LegalPage({ title, children, draft = true, intro }: { title: string; children: ReactNode; draft?: boolean; intro?: ReactNode }) {
  return (
    <div className="pt-safe pb-safe mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <Link href="/signup" className="mb-6 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent">
        <ArrowLeft size={15} /> Back
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
      {draft && (
        <div className="mt-4 rounded-xl border border-pr/30 bg-pr/10 px-4 py-3 text-sm">
          <strong>Draft.</strong> This is a temporary version written in plain language while CoachFlow is being set up. It has not been reviewed by a lawyer and will be
          updated. Questions: {LEGAL_CONTACT}.
        </div>
      )}
      {intro}
      <div className="legal mt-6 space-y-6 text-sm leading-relaxed [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted [&_li]:text-muted [&_ul]:space-y-1">{children}</div>
    </div>
  );
}
