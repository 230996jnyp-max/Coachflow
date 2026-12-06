import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * Support questions and feedback sent from the public /support page (or from inside the app). They live in their own file (like
 * schemaClips.ts) so they never collide with other work on the main schema; db.ts runs SUPPORT_DDL after the other DDL.
 * The optional screenshot is a small shrunken picture kept as base64 text, like the app's other photos. A signed-in sender's id is kept
 * so the message goes with their account when it is deleted (see accountPurge.ts); a logged-out sender has none.
 */
export const supportTickets = pgTable(
  "support_tickets",
  {
    id: text("id").primaryKey(),
    /** The short reference the sender is given, e.g. SUP-7K2QXM. */
    ref: text("ref").notNull(),
    /** SUPPORT (a question or a problem) | FEEDBACK (an idea, praise, or something confusing). */
    kind: text("kind").notNull(),
    category: text("category").notNull(),
    /** 1-5, feedback only. */
    rating: integer("rating"),
    subject: text("subject").notNull().default(""),
    message: text("message").notNull(),
    name: text("name").notNull().default(""),
    /** Where our reply goes. Empty when a feedback sender chose not to leave one. */
    email: text("email").notNull().default(""),
    userId: text("user_id"),
    username: text("username"),
    /** OWNER | COACH | CLIENT | SOLO | GYM, or null when the sender wasn't signed in. */
    role: text("role"),
    /** The page they were on (path only), and their browser, to help us reproduce a problem. */
    page: text("page").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    /** NEW | IN_PROGRESS | DONE */
    status: text("status").notNull().default("NEW"),
    adminNote: text("admin_note").notNull().default(""),
    attachmentMime: text("attachment_mime"),
    attachmentB64: text("attachment_b64"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("support_tickets_status_idx").on(t.status, t.createdAt), index("support_tickets_user_idx").on(t.userId)],
);
export type SupportTicketRow = typeof supportTickets.$inferSelect;

export const SUPPORT_DDL = [
  `CREATE TABLE IF NOT EXISTS support_tickets (
    id text PRIMARY KEY,
    ref text NOT NULL,
    kind text NOT NULL,
    category text NOT NULL,
    rating integer,
    subject text NOT NULL DEFAULT '',
    message text NOT NULL,
    name text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    user_id text,
    username text,
    role text,
    page text NOT NULL DEFAULT '',
    user_agent text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'NEW',
    admin_note text NOT NULL DEFAULT '',
    attachment_mime text,
    attachment_b64 text,
    replied_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS support_tickets_status_idx ON support_tickets (status, created_at)`,
  `CREATE INDEX IF NOT EXISTS support_tickets_user_idx ON support_tickets (user_id)`,
];
