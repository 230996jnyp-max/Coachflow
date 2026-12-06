import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { listTickets } from "@/lib/server/supportInbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET ?status=NEW|IN_PROGRESS|DONE&kind=SUPPORT|FEEDBACK — the platform owner's support inbox (newest first) with the counts per status. */
export const GET = route(async (req) => {
  await requireUser(["OWNER"]);
  const u = new URL(req.url);
  const s = u.searchParams.get("status");
  const k = u.searchParams.get("kind");
  return NextResponse.json(
    await listTickets({
      status: s === "NEW" || s === "IN_PROGRESS" || s === "DONE" ? s : null,
      kind: k === "SUPPORT" || k === "FEEDBACK" ? k : null,
    }),
  );
});
