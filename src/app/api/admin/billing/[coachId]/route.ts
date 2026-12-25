import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { setExemption, subjectOf } from "@/lib/server/exemptions";
import { badRequest, notFound, readJson, route } from "@/lib/server/http";
import { db } from "@/lib/server/db";
import { users } from "@/lib/server/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ coachId: string }> };

/** POST { exempt } — the owner turns "Exempt / Beta Lifetime Access" on or off for a coach (no end date). The owner themself is always exempt. */
export const POST = route<Ctx>(async (req, ctx) => {
  const body = await readJson(req);
  const me = await requireUser(["OWNER"]);
  const { coachId } = await ctx.params;
  if (typeof body.exempt !== "boolean") throw badRequest("exempt must be true or false.");
  const d = await db();
  const [coach] = await d.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, coachId)).limit(1);
  if (!coach || coach.role === "CLIENT") throw notFound("Coach not found.");
  if (coach.role === "OWNER" && !body.exempt) throw badRequest("The owner always has free lifetime access.");
  // The same as the coach subscription switch in "Payment exemptions" (no end date), so it is logged and the coach is told.
  if (coach.role !== "OWNER") await setExemption(me.id, await subjectOf("user", coachId), "plan", { on: body.exempt, untilDay: null });
  return NextResponse.json({ ok: true });
});
