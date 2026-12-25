import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { exemptionView, setExemption, subjectOf } from "@/lib/server/exemptions";
import { badRequest, readJson, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ kind: string; id: string }> };

/** GET — what a coach, gym or solo user can be exempted from, what is on now, and the change history. Platform owner only. */
export const GET = route<Ctx>(async (_req, ctx) => {
  await requireUser(["OWNER"]);
  const { kind, id } = await ctx.params;
  const s = await subjectOf(kind, id);
  return NextResponse.json({ name: s.name, audience: s.audience, ...(await exemptionView(s)) });
});

/** POST { item, on, until?: "YYYY-MM-DD" | null, note? } — switch one item's exemption on (or change its date or note) or off. */
export const POST = route<Ctx>(async (req, ctx) => {
  const body = await readJson(req);
  const me = await requireUser(["OWNER"]);
  const { kind, id } = await ctx.params;
  if (typeof body.on !== "boolean") throw badRequest("on must be true or false.");
  const s = await subjectOf(kind, id);
  const change = await setExemption(me.id, s, body.item, { on: body.on, untilDay: body.until, note: body.note });
  // Read the subject again: the change can move their free-month date.
  const fresh = await subjectOf(kind, id);
  return NextResponse.json({ ok: true, ...change, name: fresh.name, audience: fresh.audience, ...(await exemptionView(fresh)) });
});
