import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { receipts } from "@/db/schema";
import { formatLongDate } from "./dates";
import { formatNairaShort } from "./money";

export interface PublicReceipt {
  receiptNo: string;
  payer: string;
  amount: string;
  /** Date paid (value date), as printed on the receipt. */
  datePaid: string;
  status: "Confirmed" | "Provisional" | "Reversed";
}

/**
 * What anyone holding a receipt may see (owner's decision, Dec 2026): these five fields and nothing
 * else. Looked up by the receipt's random id, never by its number, so receipts can't be listed by counting.
 */
export async function getPublicReceipt(db: Db, id: string): Promise<PublicReceipt | null> {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [r] = await db
    .select({
      receiptNo: receipts.receiptNo,
      payerName: receipts.payerName,
      amountPaid: receipts.amountPaid,
      valueDate: receipts.valueDate,
      status: receipts.status,
    })
    .from(receipts)
    .where(eq(receipts.id, id))
    .limit(1);
  if (!r) return null;
  return {
    receiptNo: r.receiptNo,
    payer: r.payerName,
    amount: formatNairaShort(r.amountPaid),
    datePaid: formatLongDate(r.valueDate),
    status: r.status === "Pending Confirmation" ? "Provisional" : r.status,
  };
}
