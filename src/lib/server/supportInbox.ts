import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { LIMITS, categoriesFor, categoryLabel, IMAGE_MIMES, type ImageMime, type TicketKind, type TicketStatus, type TicketView } from "@/lib/supportForm";
import { SUPPORT_EMAIL } from "@/lib/support";
import { db } from "./db";
import { notify } from "./groups";
import { badRequest, email as checkEmail, notFound, str } from "./http";
import { escapeHtml, layout, sendMail } from "./mail";
import { hit } from "./rateLimit";
import { supportTickets, type SupportTicketRow } from "./schemaSupport";
import { users, type UserRow } from "./schema";
import { verifyCaptcha } from "./signup";

/*
 * Support questions and feedback. Anyone can send one (signed in or not); a signed-in sender's name, email and role come from their
 * account, never from what the form says. The owner reads them in Admin > Support, and can reply by email from there.
 */

/** A short reference people can quote, without the look-alike letters. */
function makeRef(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let s = "";
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return `SUP-${s}`;
}

/** The first bytes of a PNG, JPEG or WebP file: what the file really is, whatever the sender said it is. */
export function sniffImage(buf: Buffer): ImageMime | null {
  if (buf.length > 12 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

function readAttachment(v: unknown): { mime: ImageMime; b64: string } | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object") throw badRequest("The picture couldn't be read.");
  const { mime, data } = v as { mime?: unknown; data?: unknown };
  if (typeof data !== "string" || !data) throw badRequest("The picture couldn't be read.");
  if (typeof mime !== "string" || !(IMAGE_MIMES as readonly string[]).includes(mime)) throw badRequest("Please attach a PNG, JPEG or WebP picture.");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw badRequest("The picture couldn't be read.");
  const buf = Buffer.from(data, "base64");
  if (buf.length > LIMITS.imageBytes) throw badRequest("That picture is too large. Please use a smaller one.");
  const real = sniffImage(buf);
  if (!real || real !== mime) throw badRequest("That file isn't a valid picture.");
  return { mime: real, b64: data };
}

export interface SupportSender {
  name: string;
  email: string;
  role: string | null;
  userId: string | null;
  username: string | null;
}

/** What to call the signed-in person's kind of account, for the inbox. */
function roleOf(me: UserRow): string {
  if (me.role === "CLIENT") return me.coachId ? "CLIENT" : "SOLO";
  return me.role;
}

export function senderOf(me: UserRow | null): SupportSender | null {
  if (!me) return null;
  return { name: me.name ?? me.username, email: (me.email ?? "").toLowerCase(), role: roleOf(me), userId: me.id, username: me.username };
}

/** What the form pre-fills for a signed-in person (nothing for a visitor). */
export function formPrefill(me: UserRow | null): { name: string; email: string; role: string } | null {
  const s = senderOf(me);
  return s ? { name: s.name, email: s.email, role: s.role ?? "" } : null;
}

export interface SubmitInput {
  body: Record<string, unknown>;
  me: UserRow | null;
  ip: string;
  ipTag: string;
  userAgent: string;
}

/** Validates and saves one message, tells the owner, and confirms to the sender. Returns the reference. */
export async function submitTicket(input: SubmitInput): Promise<{ ref: string }> {
  const { body, me } = input;
  // A hidden field only a script fills in: pretend it worked.
  if (typeof body.website === "string" && body.website.trim()) return { ref: makeRef() };

  const kind: TicketKind = body.kind === "FEEDBACK" ? "FEEDBACK" : body.kind === "SUPPORT" ? "SUPPORT" : (() => { throw badRequest("Choose whether this is feedback or a support question."); })();
  const category = typeof body.category === "string" ? body.category : "";
  if (!categoriesFor(kind).some((c) => c.id === category)) throw badRequest("Please pick a topic.");
  const message = str(body.message, "Your message", { min: LIMITS.message.min, max: LIMITS.message.max });
  const subject = str(body.subject, "Subject", { optional: true, max: LIMITS.subject.max });
  let rating: number | null = null;
  if (kind === "FEEDBACK" && body.rating !== undefined && body.rating !== null && body.rating !== "") {
    const n = Number(body.rating);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw badRequest("The rating must be 1 to 5 stars.");
    rating = n;
  }

  const acct = senderOf(me);
  const name = acct?.name || str(body.name, "Your name", { max: LIMITS.name.max });
  // Signed-in people reply to their account's email; if the account has none (some client accounts), they type one.
  const typed = checkEmail(body.email, "Email", true);
  const contact = acct?.email || typed;
  if (kind === "SUPPORT" && !contact) throw badRequest("Email is required so we can reply.");

  const attachment = readAttachment(body.attachment);
  const page = typeof body.page === "string" && body.page.startsWith("/") ? body.page.slice(0, 200).split("?")[0] : "";

  // Spam brakes: the robot check (when keys are set), then per network address, per email, and overall.
  await verifyCaptcha(body.captcha, input.ip);
  await hit(`support:ip:${input.ipTag}`, 6, 3_600_000, "You've sent a few messages already. Please try again in an hour.");
  // The address itself is never kept in the rate-limit table (so deleting an account leaves nothing of it there).
  if (contact) await hit(`support:mail:${createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}|support|${contact}`).digest("hex").slice(0, 24)}`, 5, 86_400_000, "You've sent several messages today. We'll get back to you soon.");
  await hit("support:all", 400, 86_400_000, "We're getting a lot of messages right now. Please try again later.");

  const d = await db();
  const id = `st_${randomUUID()}`;
  let ref = makeRef();
  const row = {
    id,
    ref,
    kind,
    category,
    rating,
    subject,
    message,
    name,
    email: contact,
    userId: acct?.userId ?? null,
    username: acct?.username ?? null,
    role: acct?.role ?? null,
    page,
    userAgent: input.userAgent.slice(0, 300),
    attachmentMime: attachment?.mime ?? null,
    attachmentB64: attachment?.b64 ?? null,
  };
  for (let attempt = 0; ; attempt++) {
    try {
      await d.insert(supportTickets).values({ ...row, ref });
      break;
    } catch (e) {
      // Two messages drawing the same short reference is possible but rare: draw again.
      if (attempt >= 2) throw e;
      ref = makeRef();
    }
  }

  await Promise.allSettled([tellOwner({ ...row, ref }), confirmToSender({ kind, ref, name, email: contact })]);
  return { ref };
}

const ownerIds = async (): Promise<string[]> => {
  const d = await db();
  return (await d.select({ id: users.id }).from(users).where(eq(users.role, "OWNER"))).map((r) => r.id);
};

async function tellOwner(t: { kind: TicketKind; ref: string; category: string; rating: number | null; subject: string; message: string; name: string; email: string; role: string | null; username: string | null; page: string; attachmentMime: string | null }): Promise<void> {
  const label = t.kind === "FEEDBACK" ? "Feedback" : "Support";
  const topic = categoryLabel(t.kind, t.category);
  const title = t.subject || t.message.slice(0, 60);
  const who = `${t.name}${t.email ? ` <${t.email}>` : ""}${t.role ? ` (${t.role.toLowerCase()}${t.username ? `, @${t.username}` : ""})` : " (not signed in)"}`;
  const lines = [`${label}: ${topic}`, `Reference: ${t.ref}`, `From: ${who}`, t.rating ? `Rating: ${t.rating}/5` : "", t.page ? `Page: ${t.page}` : "", t.attachmentMime ? "A screenshot is attached in Admin > Support." : "", "", t.message].filter((l, i) => l !== "" || i > 0);
  const text = `${lines.join("\n")}\n\nOpen Admin > Support to reply.`;
  const html = layout(
    `New ${label.toLowerCase()} message`,
    `<p style="margin:0 0 6px;color:#8892A6;font-size:13px;">${escapeHtml(topic)} · ${escapeHtml(t.ref)}</p><p style="margin:0 0 6px;color:#E8ECF4;"><strong>${escapeHtml(who)}</strong></p>${t.rating ? `<p style="margin:0 0 6px;color:#E8ECF4;">Rating: ${t.rating}/5</p>` : ""}${t.page ? `<p style="margin:0 0 6px;color:#8892A6;font-size:13px;">Page: ${escapeHtml(t.page)}</p>` : ""}<p style="margin:12px 0 0;color:#E8ECF4;white-space:pre-wrap;">${escapeHtml(t.message)}</p>${t.attachmentMime ? `<p style="margin:12px 0 0;color:#8892A6;font-size:13px;">A screenshot is attached in Admin &gt; Support.</p>` : ""}`,
  );
  await sendMail({ to: SUPPORT_EMAIL, replyTo: t.email || undefined, subject: `[CoachFlow ${label}] ${title} (${t.ref})`, text, html }).catch(() => undefined);
  // And in the app, for the owner(s).
  await notify(await ownerIds(), "support_ticket", { title: `New ${label.toLowerCase()} message`, body: `${t.name}: ${t.message.slice(0, 120)}`, link: "/admin?tab=support" }, { email: false }).catch(() => undefined);
}

async function confirmToSender(t: { kind: TicketKind; ref: string; name: string; email: string }): Promise<void> {
  if (!t.email) return;
  const first = (t.name || "there").split(" ")[0];
  const what = t.kind === "FEEDBACK" ? "feedback" : "message";
  const text = `Hi ${first},\n\nThanks for your ${what}. We've got it. Your reference is ${t.ref}.\n\n${t.kind === "SUPPORT" ? "We usually reply within two working days, by email." : "We read every piece of feedback, and we'll reply if we have a question."}\n\nPlease don't send passwords or card numbers by email.\n\nThe CoachFlow team`;
  const html = layout(`We got your ${what}`, `<p style="margin:0 0 12px;color:#E8ECF4;">Hi ${escapeHtml(first)}, thanks for your ${what}. We've got it.</p><p style="margin:0 0 12px;color:#E8ECF4;">Your reference is <strong>${escapeHtml(t.ref)}</strong>.</p><p style="margin:0;color:#8892A6;font-size:13px;">${t.kind === "SUPPORT" ? "We usually reply within two working days, by email." : "We read every piece of feedback, and we'll reply if we have a question."} Please don't send passwords or card numbers by email.</p>`);
  await sendMail({ to: t.email, replyTo: SUPPORT_EMAIL, subject: `We got your ${what} (${t.ref})`, text, html }).catch(() => undefined);
}

/* ---------------- The owner's inbox ---------------- */
const viewOf = (r: SupportTicketRow): TicketView => ({
  id: r.id,
  ref: r.ref,
  kind: r.kind as TicketKind,
  category: r.category,
  rating: r.rating,
  subject: r.subject,
  message: r.message,
  name: r.name,
  email: r.email,
  username: r.username,
  role: r.role,
  page: r.page,
  status: r.status as TicketStatus,
  adminNote: r.adminNote,
  hasAttachment: !!r.attachmentB64,
  repliedAt: r.repliedAt ? r.repliedAt.toISOString() : null,
  createdAt: r.createdAt.toISOString(),
});

export async function listTickets(filter: { status?: TicketStatus | null; kind?: TicketKind | null } = {}): Promise<{ tickets: TicketView[]; counts: { NEW: number; IN_PROGRESS: number; DONE: number } }> {
  const d = await db();
  const conds = [filter.status ? eq(supportTickets.status, filter.status) : undefined, filter.kind ? eq(supportTickets.kind, filter.kind) : undefined].filter((c): c is NonNullable<typeof c> => !!c);
  const rows = await d
    .select()
    .from(supportTickets)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(supportTickets.createdAt))
    .limit(200);
  const grouped = await d.select({ status: supportTickets.status, n: count() }).from(supportTickets).groupBy(supportTickets.status);
  const counts = { NEW: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const g of grouped) if (g.status in counts) counts[g.status as TicketStatus] = Number(g.n);
  return { tickets: rows.map(viewOf), counts };
}

async function getRow(id: string): Promise<SupportTicketRow> {
  const d = await db();
  const [r] = await d.select().from(supportTickets).where(eq(supportTickets.id, id)).limit(1);
  if (!r) throw notFound("That message doesn't exist.");
  return r;
}

export async function ticketAttachment(id: string): Promise<{ mime: ImageMime; bytes: Buffer }> {
  const r = await getRow(id);
  if (!r.attachmentB64 || !r.attachmentMime) throw notFound("No picture on that message.");
  return { mime: r.attachmentMime as ImageMime, bytes: Buffer.from(r.attachmentB64, "base64") };
}

export async function updateTicket(id: string, patch: { status?: unknown; adminNote?: unknown }): Promise<TicketView> {
  await getRow(id);
  const set: Partial<typeof supportTickets.$inferInsert> = { updatedAt: new Date() };
  if (patch.status !== undefined) {
    if (patch.status !== "NEW" && patch.status !== "IN_PROGRESS" && patch.status !== "DONE") throw badRequest("Unknown status.");
    set.status = patch.status;
  }
  if (patch.adminNote !== undefined) set.adminNote = str(patch.adminNote, "Note", { optional: true, max: LIMITS.note.max });
  const d = await db();
  await d.update(supportTickets).set(set).where(eq(supportTickets.id, id));
  return viewOf(await getRow(id));
}

/** The owner answers by email (from the support address; replies come back to it). The message is marked done. */
export async function replyToTicket(id: string, replyText: unknown): Promise<TicketView> {
  const r = await getRow(id);
  if (!r.email) throw badRequest("The sender didn't leave an email address, so there's nobody to reply to.");
  const reply = str(replyText, "Your reply", { min: LIMITS.reply.min, max: LIMITS.reply.max });
  const first = (r.name || "there").split(" ")[0];
  const quoted = r.message.length > 600 ? `${r.message.slice(0, 600)}…` : r.message;
  const text = `Hi ${first},\n\n${reply}\n\n— The CoachFlow team\n\nYour message (${r.ref}):\n${quoted}`;
  const html = layout(`Re: your CoachFlow ${r.kind === "FEEDBACK" ? "feedback" : "message"}`, `<p style="margin:0 0 12px;color:#E8ECF4;">Hi ${escapeHtml(first)},</p><p style="margin:0 0 16px;color:#E8ECF4;white-space:pre-wrap;">${escapeHtml(reply)}</p><p style="margin:0 0 12px;color:#E8ECF4;">The CoachFlow team</p><p style="margin:0;color:#8892A6;font-size:13px;white-space:pre-wrap;">Your message (${escapeHtml(r.ref)}):\n${escapeHtml(quoted)}</p>`);
  const res = await sendMail({ to: r.email, replyTo: SUPPORT_EMAIL, subject: `Re: your CoachFlow message (${r.ref})`, text, html });
  if (res.status === "failed") throw badRequest("The email couldn't be sent. Please try again, or reply from your own inbox.");
  const d = await db();
  await d.update(supportTickets).set({ status: "DONE", repliedAt: new Date(), updatedAt: new Date() }).where(eq(supportTickets.id, id));
  return viewOf(await getRow(id));
}

/** Removes everything a person sent: tickets tied to their account, and ones they sent while signed out from the same address. */
export async function purgeSupportFor(userId: string, mail: string): Promise<void> {
  const d = await db();
  await d.delete(supportTickets).where(eq(supportTickets.userId, userId));
  if (mail) await d.delete(supportTickets).where(eq(supportTickets.email, mail.toLowerCase()));
}
