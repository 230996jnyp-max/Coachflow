import type { Metadata } from "next";
import { LegalPage } from "@/components/signup/LegalPage";

export const metadata: Metadata = { title: "Terms of Use" };

import { SECTIONS, type Block } from "./sections";

function Blocks({ body }: { body: Block[] }) {
  return (
    <>
      {body.map((b, i) =>
        typeof b === "string" ? (
          <p key={i}>{b}</p>
        ) : (
          <ul key={i}>
            {b.map((li, j) => (
              <li key={j}>{li}</li>
            ))}
          </ul>
        ),
      )}
    </>
  );
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      draft={false}
      intro={
        <>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            These Terms are the agreement between you and CoachFlow for using coachflow.pro, the CoachFlow web app and apps, and everything we offer through them. Please read
            them. By creating an account or using CoachFlow, you agree to them and to our{" "}
            <a className="font-semibold text-accent" href="/privacy">
              Privacy Policy
            </a>
            .
          </p>
          <nav aria-label="Contents" className="mt-4 rounded-xl border border-line bg-surface p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Contents</div>
            <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a className="inline-flex min-h-8 items-center font-semibold text-accent" href={`#${s.id}`}>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </>
      }
    >
      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-4">
          <h2>{s.title}</h2>
          <div className="space-y-2">
            <Blocks body={s.body} />
          </div>
        </section>
      ))}
    </LegalPage>
  );
}
