import { integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/*
 * Exercise clips that coaches film or own and add to an exercise. They live in their own file (like schemaFlow.ts) so they never
 * collide with other work on the main schema; db.ts runs CLIPS_DDL after the other DDL. A coach has at most one clip per exercise.
 * The video itself is base64 text (the app already stores its photos that way); the app shrinks every clip on the phone first, so a
 * clip is a few MB at most.
 */
export const exerciseClips = pgTable(
  "exercise_clips",
  {
    ownerId: text("owner_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    durationMs: integer("duration_ms").notNull().default(0),
    dataB64: text("data_b64").notNull(),
    /** When the coach confirmed they own the video (or have the right to use it) and anyone in it agreed. */
    ownerConfirmedAt: timestamp("owner_confirmed_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.exerciseId] })],
);
export type ExerciseClipRow = typeof exerciseClips.$inferSelect;

export const CLIPS_DDL = [
  `CREATE TABLE IF NOT EXISTS exercise_clips (owner_id text NOT NULL, exercise_id text NOT NULL, mime text NOT NULL, size integer NOT NULL, duration_ms integer NOT NULL DEFAULT 0, data_b64 text NOT NULL, owner_confirmed_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (owner_id, exercise_id))`,
];
