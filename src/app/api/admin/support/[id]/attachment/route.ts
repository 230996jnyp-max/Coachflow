import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { ticketAttachment } from "@/lib/server/supportInbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — the screenshot on a support message, for the owner only. Served only as an image (its type was checked against its bytes on the way in; nosniff stops a browser treating it as anything else). */
export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  await requireUser(["OWNER"]);
  const { id } = await ctx.params;
  const { mime, bytes } = await ticketAttachment(id);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": mime, "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
});
