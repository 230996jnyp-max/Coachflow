import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { assertSameOrigin, badRequest, readJson, route } from "@/lib/server/http";
import { replyToTicket, updateTicket } from "@/lib/server/supportInbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH { status?, adminNote? } — move a message along or keep a private note on it. Owner only. */
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  assertSameOrigin(req);
  const body = await readJson(req, 10_000);
  await requireUser(["OWNER"]);
  const { id } = await ctx.params;
  return NextResponse.json({ ticket: await updateTicket(id, { status: body.status, adminNote: body.adminNote }) });
});

/** POST { action: "reply", message } — answer the sender by email and mark the message done. Owner only. */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  assertSameOrigin(req);
  const body = await readJson(req, 10_000);
  await requireUser(["OWNER"]);
  const { id } = await ctx.params;
  if (body.action !== "reply") throw badRequest("Unknown action.");
  return NextResponse.json({ ticket: await replyToTicket(id, body.message) });
});
