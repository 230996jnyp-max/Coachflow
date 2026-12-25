import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { activeExemptions } from "@/lib/server/exemptions";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — every payment exemption set in Admin that is still running (for the badges on the Users list). Platform owner only. */
export const GET = route(async () => {
  await requireUser(["OWNER"]);
  return NextResponse.json({ active: await activeExemptions() });
});
