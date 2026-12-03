import type { PGlite } from "@electric-sql/pglite";
import { and, desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { auditLog, bankStatementTotals, lists, receipts, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { UserFacingError } from "@/lib/action-result";
import { AUDIT_ACTIONS, type AuditActor } from "@/lib/audit";
import { renameListValue } from "@/lib/lists-service";
import { createTestDb } from "./helpers/db";

let db: Db;
let client: PGlite;
let admin: AuditActor;

const BANK1 = "OGSERC Revenue Account - [Bank 1]";
const BANK2 = "OGSERC Revenue Account - [Bank 2]";

beforeAll(async () => {
  ({ db, client } = await createTestDb());
  await seedDatabase(db, { withSample: true });
  const [a] = await db
    .insert(users)
    .values({ name: "Admin", email: "admin@test", passwordHash: "x", roles: ["admin"] })
    .returning({ id: users.id, name: users.name });
  admin = { id: a!.id, name: a!.name };
});

afterAll(async () => {
  await client.close();
});

async function listId(listName: string, value: string) {
  const [row] = await db
    .select({ id: lists.id })
    .from(lists)
    .where(and(eq(lists.listName, listName), eq(lists.value, value)));
  return row!.id;
}

const countReceipts = async (account: string) =>
  (await db.select({ id: receipts.id }).from(receipts).where(eq(receipts.collectingAccount, account))).length;

describe("payment channels", () => {
  it("offers bank draft and cheque separately, and direct payment", async () => {
    const { db, client } = await createTestDb();
    await seedDatabase(db, { withSample: false });
    const rows = await db.select().from(lists).where(eq(lists.listName, "Payment channels")).orderBy(lists.sortOrder);
    expect(rows.filter((r) => r.active).map((r) => r.value)).toEqual([
      "Remita (TSA)",
      "Bank Transfer",
      "Bank Draft",
      "Cheque",
      "POS / Card",
      "Direct Bank Deposit",
      "Direct Payment",
    ]);
    expect(rows.filter((r) => !r.active).map((r) => r.value)).toEqual(["Bank Draft / Cheque"]);
    await client.close();
  });
});

describe("renaming a collecting account", () => {
  it("renames the value and carries receipts and statement totals with it, audited once", async () => {
    const id = await listId("Collecting accounts", BANK1);
    const before = await countReceipts(BANK1);
    expect(before).toBeGreaterThan(0);
    await db.insert(bankStatementTotals).values({
      financialYear: 2026,
      month: 3,
      collectingAccount: BANK1,
      statementTotal: "1000.00",
      enteredBy: "Admin",
    });

    const name = "OGSERC Revenue Account - Test Bank 0123456789";
    const r = await renameListValue(db, admin, id, name);
    expect(r).toEqual({ oldValue: BANK1, newValue: name, receipts: before, statements: 1 });

    expect(await countReceipts(BANK1)).toBe(0);
    expect(await countReceipts(name)).toBe(before);
    const [list] = await db.select().from(lists).where(eq(lists.id, id));
    expect(list!.value).toBe(name);
    const [stmt] = await db
      .select()
      .from(bankStatementTotals)
      .where(eq(bankStatementTotals.collectingAccount, name));
    expect(stmt!.month).toBe(3);

    const [audit] = await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1);
    expect(audit!.action).toBe(AUDIT_ACTIONS.listValueChanged);
    expect(audit!.reference).toBe("Collecting accounts");
    expect(audit!.details).toMatchObject({
      changes: { value: { old: BANK1, new: name } },
      receiptsUpdated: before,
      statementTotalsUpdated: 1,
    });
  });

  it("refuses a name already in the list, case-insensitively, and changes nothing", async () => {
    const id = await listId("Collecting accounts", BANK2);
    const before = await countReceipts(BANK2);
    await expect(renameListValue(db, admin, id, "ogserc revenue account - test bank 0123456789")).rejects.toThrow(
      UserFacingError,
    );
    expect(await countReceipts(BANK2)).toBe(before);
  });

  it("does nothing when the name is unchanged", async () => {
    const id = await listId("Collecting accounts", BANK2);
    const [last] = await db.select({ id: auditLog.id }).from(auditLog).orderBy(desc(auditLog.id)).limit(1);
    expect(await renameListValue(db, admin, id, BANK2)).toMatchObject({ receipts: 0, statements: 0 });
    const [now] = await db.select({ id: auditLog.id }).from(auditLog).orderBy(desc(auditLog.id)).limit(1);
    expect(now!.id).toBe(last!.id);
  });

  it("refuses lists other than collecting accounts", async () => {
    const [row] = await db.select({ id: lists.id }).from(lists).where(eq(lists.listName, "LGAs")).limit(1);
    await expect(renameListValue(db, admin, row!.id, "Somewhere")).rejects.toThrow("can't be edited");
  });
});
