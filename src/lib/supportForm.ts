/** The support / feedback form: what can be chosen and how much can be sent. Shared by the page, the API and the Admin inbox. */

export type TicketKind = "SUPPORT" | "FEEDBACK";
export type TicketStatus = "NEW" | "IN_PROGRESS" | "DONE";

export const SUPPORT_CATEGORIES = [
  { id: "account", label: "Signing in or my account" },
  { id: "billing", label: "Payments or my subscription" },
  { id: "bug", label: "Something isn't working" },
  { id: "howto", label: "How do I…?" },
  { id: "other", label: "Something else" },
] as const;

export const FEEDBACK_CATEGORIES = [
  { id: "idea", label: "An idea or a feature I'd like" },
  { id: "praise", label: "Something I like" },
  { id: "confusing", label: "Something confusing" },
  { id: "other", label: "Something else" },
] as const;

export const categoriesFor = (kind: TicketKind) => (kind === "SUPPORT" ? SUPPORT_CATEGORIES : FEEDBACK_CATEGORIES);
export const categoryLabel = (kind: TicketKind, id: string): string => categoriesFor(kind).find((c) => c.id === id)?.label ?? id;

export const LIMITS = {
  message: { min: 10, max: 4000 },
  subject: { max: 120 },
  name: { max: 80 },
  note: { max: 2000 },
  reply: { min: 2, max: 4000 },
  /** The picture, after the phone has shrunk it. The server checks the real size and the file's first bytes. */
  imageBytes: 900_000,
} as const;

export const IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageMime = (typeof IMAGE_MIMES)[number];

export const STATUS_LABEL: Record<TicketStatus, string> = { NEW: "New", IN_PROGRESS: "In progress", DONE: "Done" };

/** What the Admin inbox shows for one message (never the picture itself: that has its own address). */
export interface TicketView {
  id: string;
  ref: string;
  kind: TicketKind;
  category: string;
  rating: number | null;
  subject: string;
  message: string;
  name: string;
  email: string;
  username: string | null;
  role: string | null;
  page: string;
  status: TicketStatus;
  adminNote: string;
  hasAttachment: boolean;
  repliedAt: string | null;
  createdAt: string;
}
