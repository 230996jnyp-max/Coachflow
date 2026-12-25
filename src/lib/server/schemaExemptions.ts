import { index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/*
 * Payment exemptions the platform owner gives (Admin > Users): per person or per gym, per item (the coach subscription, the gym plan,
 * a voice add-on, the solo AI trainer plan), with an optional end date and a private note. In their own file like schemaSupport.ts;
 * db.ts runs EXEMPTION_DDL after the other DDL. Rules and side effects are in exemptions.ts.
 */
export const paymentExemptions = pgTable(
  "payment_exemptions",
  {
    /** user | gym */
    subjectKind: text("subject_kind").notNull(),
    subjectId: text("subject_id").notNull(),
    /** plan | voice | ai_trainer | app */
    item: text("item").notNull(),
    /** When the exemption ends (null = no end). */
    until: timestamp("until", { withTimezone: true }),
    /** The owner's private note, e.g. "Beta tester". Never shown to the person. */
    note: text("note").notNull().default(""),
    setBy: text("set_by").notNull(),
    setAt: timestamp("set_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the "ends in a week" heads-up was sent (so it is sent once). */
    warnedAt: timestamp("warned_at", { withTimezone: true }),
    /** A solo user's free-month end before the exemption, so what was left of it carries on afterwards. */
    prevEnd: timestamp("prev_end", { withTimezone: true }),
    /** The Stripe subscription we set to stop at the end of its paid month, so it can be resumed if the exemption ends first. */
    stoppedSub: text("stopped_sub"),
  },
  (t) => [primaryKey({ columns: [t.subjectKind, t.subjectId, t.item] }), index("payment_exemptions_until_idx").on(t.until)],
);

/** Every change, newest kept forever: on, changed (new end date or note), off (switched off), ended (its date passed). */
export const paymentExemptionLog = pgTable(
  "payment_exemption_log",
  {
    id: text("id").primaryKey(),
    subjectKind: text("subject_kind").notNull(),
    subjectId: text("subject_id").notNull(),
    item: text("item").notNull(),
    action: text("action").notNull(),
    until: timestamp("until", { withTimezone: true }),
    note: text("note").notNull().default(""),
    /** Who did it: the owner's user id, or "system" for an end date passing. */
    actorId: text("actor_id").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_exemption_log_subject_idx").on(t.subjectKind, t.subjectId, t.at)],
);

export type PaymentExemptionRow = typeof paymentExemptions.$inferSelect;
export type PaymentExemptionLogRow = typeof paymentExemptionLog.$inferSelect;

export const EXEMPTION_DDL = [
  `CREATE TABLE IF NOT EXISTS payment_exemptions (
    subject_kind text NOT NULL,
    subject_id text NOT NULL,
    item text NOT NULL,
    until timestamptz,
    note text NOT NULL DEFAULT '',
    set_by text NOT NULL,
    set_at timestamptz NOT NULL DEFAULT now(),
    warned_at timestamptz,
    prev_end timestamptz,
    stopped_sub text,
    PRIMARY KEY (subject_kind, subject_id, item)
  )`,
  `CREATE INDEX IF NOT EXISTS payment_exemptions_until_idx ON payment_exemptions (until)`,
  `CREATE TABLE IF NOT EXISTS payment_exemption_log (
    id text PRIMARY KEY,
    subject_kind text NOT NULL,
    subject_id text NOT NULL,
    item text NOT NULL,
    action text NOT NULL,
    until timestamptz,
    note text NOT NULL DEFAULT '',
    actor_id text NOT NULL,
    at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS payment_exemption_log_subject_idx ON payment_exemption_log (subject_kind, subject_id, at)`,
  // A gym's plan exemption lives on its billing row too, as the plan state is worked out without a database call.
  `ALTER TABLE gym_billing ADD COLUMN IF NOT EXISTS exempt boolean NOT NULL DEFAULT false`,
];
