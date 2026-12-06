import { NextResponse } from "next/server";
import { aiPlanView, confirmAiPlanSession, openAiPlanPortal, startAiPlanCheckout } from "@/lib/server/aiPlan";
import { requireUser } from "@/lib/server/auth";
import { assertSameOrigin, badRequest, readJson, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** GET — what the signed-in person has (the AI trainer plan includes the AI assistant), why, the prices, and when it renews. */
export const GET = route(async () => {
  const me = await requireUser(["CLIENT"], { skipBilling: true });
  return NextResponse.json({ plan: await aiPlanView(me) });
});

/**
 * POST { action }
 *  checkout { plan: "TRAINER" }                         buy the AI trainer plan (Stripe Checkout, charged today: no free trial) or, if they
 *                                                       still have an older plan, move to it. Answers { url } or { changed: true }.
 *  confirm { sessionId }                                back from Checkout: reads their own paid session from Stripe and unlocks the plan at
 *                                                       once (the webhook does the same a moment later). Answers { confirmed, plan }.
 *  portal                                               Stripe's page to change the card, see invoices or cancel. Answers { url }.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req, 2_000);
  const me = await requireUser(["CLIENT"], { skipBilling: true });
  const origin = process.env.APP_URL || new URL(req.url).origin;
  switch (body.action) {
    case "checkout": {
      const r = await startAiPlanCheckout(me, body.plan, origin);
      return NextResponse.json({ url: r.url, changed: r.changed, plan: r.plan });
    }
    case "confirm": {
      // Back from Stripe Checkout: unlock the plan now instead of waiting for the webhook. Answers { confirmed } and the new view.
      const r = await confirmAiPlanSession(me, body.sessionId);
      return NextResponse.json({ confirmed: r.confirmed, plan: await aiPlanView(me) });
    }
    case "portal":
      return NextResponse.json({ url: await openAiPlanPortal(me, origin) });
    default:
      throw badRequest("Unknown action.");
  }
});
