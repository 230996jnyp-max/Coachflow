import { useEffect, useSyncExternalStore } from "react";
import type { BillingInfo } from "./billing";
import { IOS_PLAN_NOTE, isIosApp } from "./nativeApp";
import { api } from "./store";

/** The signed-in person's billing (trial badge, paywall, payment warning). Loaded once the app opens and refreshed now and then. */
let info: BillingInfo | null = null;
const listeners = new Set<() => void>();

const set = (next: BillingInfo | null) => {
  info = next;
  listeners.forEach((l) => l());
};

export async function refreshBilling(): Promise<void> {
  const r = await api<BillingInfo>("/api/billing");
  if (r.ok && r.data) set(r.data);
  else if (r.status === 401) set(null);
}

export function clearBilling() {
  set(null);
}

/** Starts Stripe Checkout (subscribe) or the customer portal (manage). Returns an error message, or null after sending the browser away. */
export async function openStripe(kind: "checkout" | "portal"): Promise<string | null> {
  if (isIosApp()) return IOS_PLAN_NOTE;
  const r = await api<{ url: string }>(`/api/stripe/${kind}`, { body: {} });
  if (!r.ok || !r.data?.url) return r.error ?? "Couldn't open Stripe. Please try again.";
  window.location.assign(r.data.url);
  return null;
}

/** A gym owner starts Stripe Checkout (subscribe) or the customer portal (manage the card) for the gym. Returns an error message, or null after sending the browser away. */
export async function openGymStripe(kind: "checkout" | "portal"): Promise<string | null> {
  if (isIosApp()) return IOS_PLAN_NOTE;
  const r = await api<{ url: string }>("/api/gym/billing", { body: { action: kind } });
  if (!r.ok || !r.data?.url) return r.error ?? "Couldn't open Stripe. Please try again.";
  window.location.assign(r.data.url);
  return null;
}

/** Keeps the billing info fresh for a signed-in person. `userId` changes when someone signs in or out. */
export function useBillingLoader(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    void refreshBilling();
    const t = setInterval(() => void refreshBilling(), 5 * 60_000);
    const onBlocked = () => void refreshBilling();
    window.addEventListener("coachflow-billing", onBlocked);
    return () => {
      clearInterval(t);
      window.removeEventListener("coachflow-billing", onBlocked);
      set(null); // someone else may sign in next: never show the previous person's billing
    };
  }, [userId]);
}

/* ---------------- Back from Stripe Checkout ---------------- */
/**
 * A coach or gym owner who has just paid lands on /trainer (or /gym-admin) with ?billing=success&session_id=... . Stripe's webhook can
 * arrive a few seconds after they do (or not at all), so the page asks the server to read the paid session from Stripe, and the paywall
 * waits for that instead of asking them to pay again.
 *  confirming  checking with Stripe (the paywall is held back, so they are never shown "Subscribe" a second time)
 *  done        the subscription is in place
 *  late        still not confirmed after about a minute: they are asked to check again, not to pay again
 *  refused     the session isn't this account's (signed in as someone else): the normal screen shows
 */
export interface CheckoutReturn {
  state: "confirming" | "done" | "late" | "refused";
  kind: "coach" | "gym";
}
let ret: CheckoutReturn | null = null;
const retListeners = new Set<() => void>();
const setRet = (next: CheckoutReturn | null) => {
  ret = next;
  retListeners.forEach((l) => l());
};

/** Runs once for a signed-in coach or gym owner who has just come back from Stripe. Call it from the app shell with the current path. */
export function useCheckoutReturn(userId: string | undefined, pathname: string) {
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    const sessionId = q.get("session_id") ?? "";
    const kind = pathname === "/gym-admin" ? "gym" : pathname === "/trainer" ? "coach" : null;
    if (!kind || q.get("billing") !== "success" || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return;
    let live = true;
    setRet({ state: "confirming", kind });
    void (async () => {
      for (let i = 0; i < 24 && live; i++) {
        // Ask Stripe each time, not just once: a payment that finishes a moment after they are back, or a late webhook, still gets through.
        const r = await api<{ confirmed: boolean }>(kind === "gym" ? "/api/gym/billing" : "/api/stripe/confirm", { body: kind === "gym" ? { action: "confirm", sessionId } : { sessionId } });
        if (!live) return;
        if (r.ok && r.data?.confirmed) {
          await refreshBilling();
          // Another server instance may still remember "paused" for a few seconds: look again before letting the paywall decide.
          for (let k = 0; k < 5 && live && info?.blocked; k++) {
            await new Promise((res) => setTimeout(res, 1500));
            await refreshBilling();
          }
          if (!live) return;
          setRet({ state: "done", kind });
          // Drop the long session id from the address bar, keep the "subscribed" flag the banner reads.
          window.history.replaceState(null, "", `${pathname}?billing=success`);
          return;
        }
        // Not theirs / not found: no point asking again.
        if (!r.ok && (r.status === 400 || r.status === 403)) {
          window.history.replaceState(null, "", pathname);
          setRet({ state: "refused", kind });
          return;
        }
        await new Promise((res) => setTimeout(res, 2500));
      }
      if (live) setRet({ state: "late", kind });
    })();
    return () => {
      live = false;
      setRet(null);
    };
    // Only when someone signs in or the page they are on changes between the two return pages.
  }, [userId, pathname]);
}

export function useCheckoutReturnState(): CheckoutReturn | null {
  return useSyncExternalStore(
    (cb) => {
      retListeners.add(cb);
      return () => retListeners.delete(cb);
    },
    () => ret,
    () => null,
  );
}

export function useBilling(): BillingInfo | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => info,
    () => null,
  );
}
