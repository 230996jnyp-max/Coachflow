import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";
import { ipTag } from "@/lib/server/rateLimit";
import { formPrefill, submitTicket } from "@/lib/server/supportInbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — what the support form fills in for a signed-in person ({ me: null } for a visitor). */
export const GET = route(async () => {
  return NextResponse.json({ me: formPrefill(await currentUser()) });
});

/**
 * POST — send a support question or feedback. Open to anyone (a person locked out of their account has to be able to reach us), so it
 * has a robot check when keys are set, rate limits, and strict checks on the optional picture.
 * Body: { kind: "SUPPORT" | "FEEDBACK", category, subject?, message, name?, email?, rating?, page?, attachment?: { mime, data }, captcha?, website? }
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req, 1_400_000);
  const me = await currentUser();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const r = await submitTicket({ body, me, ip, ipTag: ipTag(req), userAgent: req.headers.get("user-agent") ?? "" });
  return NextResponse.json({ ok: true, ref: r.ref });
});
