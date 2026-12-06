"use client";

import { LoaderCircle, LogOut, RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { CheckoutReturn } from "@/lib/billingState";
import { logout } from "@/lib/store";

/**
 * Shown in place of the paywall for the few seconds after someone pays on Stripe, while we confirm it with Stripe. Without it the person
 * lands back on "Subscribe" (the webhook hasn't arrived yet) and may pay twice.
 */
export function CheckoutReturnScreen({ back }: { back: CheckoutReturn }) {
  const what = back.kind === "gym" ? "your gym's subscription" : "your subscription";
  const late = back.state === "late";
  return (
    <div className="pt-safe pb-safe animate-fade-in flex min-h-dvh items-center justify-center bg-bg px-4 py-10">
      <Card className="w-full max-w-md space-y-4 p-6 text-center" role="status" aria-live="polite">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          {late ? <RefreshCw size={26} /> : <LoaderCircle size={28} className="animate-spin" />}
        </div>
        {late ? (
          <>
            <h1 className="text-xl font-bold">Still confirming your payment</h1>
            <p className="text-sm text-muted">
              Stripe hasn&apos;t confirmed {what} yet. This can take a minute or two. Tap Check again shortly, and please <strong className="text-ink">don&apos;t pay again</strong>: if the payment went through, it will switch on by itself.
            </p>
            <Button size="lg" className="w-full" onClick={() => window.location.reload()}>
              <RefreshCw size={16} /> Check again
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold">Payment received</h1>
            <p className="text-sm text-muted">Switching on {what}. This only takes a moment.</p>
          </>
        )}
        <button
          type="button"
          onClick={async () => {
            await logout();
            window.location.assign("/login");
          }}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <LogOut size={15} /> Sign out
        </button>
      </Card>
    </div>
  );
}
