import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { confirmCoachCheckout } from "@/lib/server/billing";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST { sessionId } — a coach is back from Stripe Checkout. Reads their own session from Stripe and, if it is paid, switches the
 * subscription on at once (the webhook does the same a moment later). Answers { confirmed }. Skips the paywall on purpose: this is how
 * a blocked coach gets out of it.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req, 2_000);
  const me = await requireUser(["OWNER", "COACH"], { skipBilling: true });
  return NextResponse.json(await confirmCoachCheckout(me, body.sessionId));
});
