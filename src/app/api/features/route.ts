import { NextResponse } from "next/server";
import { consultsReady } from "@/lib/server/consult";

/**
 * GET — which optional features are switched on in this deployment, for the screens that mention them (the guided tour and
 * What's new). Nothing personal; the same answer for everyone. Video consults count as on only when Stripe, Daily and payouts are set up.
 */
export async function GET() {
  // Not cached (every API answer is no-store, next.config.ts); the screens ask once per page load.
  return NextResponse.json({ consults: consultsReady() });
}
