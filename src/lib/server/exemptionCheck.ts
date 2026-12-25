import "server-only";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import type { ExemptItem, ExemptSubjectKind } from "@/lib/exemptions";
import { db } from "./db";
import { paymentExemptions } from "./schemaExemptions";

/** Is this person or gym exempted from paying for this item right now? (Kept tiny, with no other imports, so plan code can ask it.) */
export async function exemptNow(kind: ExemptSubjectKind, id: string, item: ExemptItem, now = new Date()): Promise<boolean> {
  try {
    const d = await db();
    const [r] = await d
      .select({ item: paymentExemptions.item })
      .from(paymentExemptions)
      .where(and(eq(paymentExemptions.subjectKind, kind), eq(paymentExemptions.subjectId, id), eq(paymentExemptions.item, item), or(isNull(paymentExemptions.until), gt(paymentExemptions.until, now))))
      .limit(1);
    return !!r;
  } catch {
    return false;
  }
}
