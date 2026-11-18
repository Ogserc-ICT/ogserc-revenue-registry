import { and, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { bankStatementTotals, lists, receipts } from "@/db/schema";
import { UserFacingError } from "./action-result";
import { type AuditActor, AUDIT_ACTIONS, writeAudit } from "./audit";
import { RENAMABLE_LISTS } from "./lists";

export interface RenameResult {
  oldValue: string;
  newValue: string;
  receipts: number;
  statements: number;
}

/**
 * Renames a list value in place (owner's decision, Nov 2026): it is the same account under a better
 * name, e.g. "OGSERC Revenue Account - [Bank 1]" becoming the real bank and account number.
 * Receipts and bank statement totals that use the old name follow it, in the same transaction,
 * with one audit entry recording how many rows changed.
 */
export async function renameListValue(db: Db, actor: AuditActor, id: number, value: string): Promise<RenameResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(lists).where(eq(lists.id, id)).for("update");
    if (!row) throw new UserFacingError("That value no longer exists. Refresh the page.");
    if (!RENAMABLE_LISTS.includes(row.listName)) throw new UserFacingError("Values in this list can't be edited.");
    const oldValue = row.value;
    if (oldValue === value) return { oldValue, newValue: value, receipts: 0, statements: 0 };

    const dup = await tx
      .select({ id: lists.id })
      .from(lists)
      .where(and(eq(lists.listName, row.listName), ne(lists.id, id), sql`lower(${lists.value}) = lower(${value})`));
    if (dup[0]) {
      throw new UserFacingError("Check the highlighted field.", { value: `"${value}" is already in this list.` });
    }

    // Statement totals are unique per month and account, so the new name must not already have its own.
    const clash = await tx
      .select({ id: bankStatementTotals.id })
      .from(bankStatementTotals)
      .where(eq(bankStatementTotals.collectingAccount, value))
      .limit(1);
    if (clash[0]) {
      throw new UserFacingError("Check the highlighted field.", {
        value: `Bank recon already has statement totals under "${value}". Pick a different name.`,
      });
    }

    await tx.update(lists).set({ value }).where(eq(lists.id, id));
    const movedReceipts = await tx
      .update(receipts)
      .set({ collectingAccount: value })
      .where(eq(receipts.collectingAccount, oldValue))
      .returning({ id: receipts.id });
    const movedStatements = await tx
      .update(bankStatementTotals)
      .set({ collectingAccount: value })
      .where(eq(bankStatementTotals.collectingAccount, oldValue))
      .returning({ id: bankStatementTotals.id });

    await writeAudit(tx, {
      actor,
      action: AUDIT_ACTIONS.listValueChanged,
      reference: row.listName,
      details: {
        id,
        changes: { value: { old: oldValue, new: value } },
        receiptsUpdated: movedReceipts.length,
        statementTotalsUpdated: movedStatements.length,
      },
    });
    return { oldValue, newValue: value, receipts: movedReceipts.length, statements: movedStatements.length };
  });
}
