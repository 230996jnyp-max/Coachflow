import "server-only";
import { and, count, eq } from "drizzle-orm";
import { db } from "./db";
import { badRequest, forbidden, HttpError, notFound } from "./http";
import { users, type UserRow } from "./schema";
import { exerciseClips, type ExerciseClipRow } from "./schemaClips";

/** The most a clip may weigh after the phone has shrunk it, how long it may run, and how many a coach may keep. */
export const CLIP_MAX_BYTES = 4_000_000;
export const CLIP_MAX_SECONDS = 25;
export const CLIP_MAX_PER_COACH = 40;

const ID = /^[A-Za-z0-9_.:-]{1,140}$/;
export const cleanExerciseId = (v: unknown): string => {
  if (typeof v !== "string" || !ID.test(v)) throw badRequest("That exercise isn't valid.");
  return v;
};

/** What the bytes really are (MP4 / MOV or WebM), looked at in the file itself, not at what the upload claims. */
export function sniffVideo(b: Buffer): "video/mp4" | "video/webm" | null {
  if (b.length > 12 && b.toString("latin1", 4, 8) === "ftyp") return "video/mp4";
  if (b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  return null;
}

const isCoach = (u: Pick<UserRow, "role">) => u.role === "COACH" || u.role === "OWNER";

/** A coach adds (or replaces) their clip for an exercise. Only the coach may do it, and they must have confirmed they own the video. */
export async function saveClip(me: UserRow, exerciseId: string, bytes: Buffer, durationMs: number, confirmed: boolean): Promise<{ size: number }> {
  if (!isCoach(me)) throw forbidden("Only coaches can add exercise videos.");
  if (!confirmed) throw badRequest("Please confirm that you filmed this video or have the right to use it, and that anyone in it agreed.");
  if (bytes.length === 0) throw badRequest("That video is empty.");
  if (bytes.length > CLIP_MAX_BYTES) throw new HttpError(413, `That video is too big (${(bytes.length / 1e6).toFixed(1)} MB). Clips can be up to ${CLIP_MAX_BYTES / 1e6} MB, so try a shorter one.`);
  const mime = sniffVideo(bytes);
  if (!mime) throw badRequest("That doesn't look like an MP4 or WebM video.");
  if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs > (CLIP_MAX_SECONDS + 2) * 1000) throw badRequest(`Clips can be up to ${CLIP_MAX_SECONDS} seconds long.`);

  const d = await db();
  const [mine] = await d.select({ n: count() }).from(exerciseClips).where(eq(exerciseClips.ownerId, me.id));
  const [had] = await d.select({ id: exerciseClips.exerciseId }).from(exerciseClips).where(and(eq(exerciseClips.ownerId, me.id), eq(exerciseClips.exerciseId, exerciseId))).limit(1);
  if (!had && Number(mine.n) >= CLIP_MAX_PER_COACH) throw badRequest(`You can keep up to ${CLIP_MAX_PER_COACH} videos. Remove one to add another.`);

  const now = new Date();
  const values = { ownerId: me.id, exerciseId, mime, size: bytes.length, durationMs: Math.round(durationMs), dataB64: bytes.toString("base64"), ownerConfirmedAt: now, updatedAt: now };
  await d.insert(exerciseClips).values(values).onConflictDoUpdate({ target: [exerciseClips.ownerId, exerciseClips.exerciseId], set: { mime, size: values.size, durationMs: values.durationMs, dataB64: values.dataB64, ownerConfirmedAt: now, updatedAt: now } });
  return { size: bytes.length };
}

export async function deleteClip(me: UserRow, exerciseId: string): Promise<void> {
  const d = await db();
  await d.delete(exerciseClips).where(and(eq(exerciseClips.ownerId, me.id), eq(exerciseClips.exerciseId, exerciseId)));
}

export interface ClipInfo {
  ownerId: string;
  ownerName: string;
  durationMs: number;
  version: number;
}

/** The clips this person may watch, by exercise: a coach sees their own, a client sees their coach's. Nobody else's. */
export async function clipsFor(me: UserRow): Promise<Record<string, ClipInfo>> {
  const ownerId = isCoach(me) ? me.id : me.coachId;
  if (!ownerId) return {};
  const d = await db();
  const rows = await d
    .select({ exerciseId: exerciseClips.exerciseId, durationMs: exerciseClips.durationMs, updatedAt: exerciseClips.updatedAt })
    .from(exerciseClips)
    .where(eq(exerciseClips.ownerId, ownerId));
  if (!rows.length) return {};
  const [o] = await d.select({ name: users.name, username: users.username }).from(users).where(eq(users.id, ownerId)).limit(1);
  const ownerName = o?.name ?? o?.username ?? "Your coach";
  return Object.fromEntries(rows.map((r) => [r.exerciseId, { ownerId, ownerName, durationMs: r.durationMs, version: r.updatedAt.getTime() }]));
}

/** One clip's file, if this person may watch it (their own, or their coach's). */
export async function clipFile(me: UserRow, ownerId: string, exerciseId: string): Promise<{ row: ExerciseClipRow; bytes: Buffer }> {
  if (me.id !== ownerId && me.coachId !== ownerId) throw notFound("That video isn't available.");
  const d = await db();
  const [row] = await d.select().from(exerciseClips).where(and(eq(exerciseClips.ownerId, ownerId), eq(exerciseClips.exerciseId, exerciseId))).limit(1);
  if (!row) throw notFound("That video isn't available.");
  return { row, bytes: Buffer.from(row.dataB64, "base64") };
}
