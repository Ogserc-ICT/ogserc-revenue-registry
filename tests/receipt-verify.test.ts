import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authConfig, PUBLIC_PATHS } from "@/auth.config";
import type { Db } from "@/db";
import { seedDatabase } from "@/db/seed";
import { receipts } from "@/db/schema";
import { getPublicReceipt } from "@/lib/receipt-verify";
import { createTestDb } from "./helpers/db";

describe("public receipt check", () => {
  let db: Db;
  let client: PGlite;
  beforeAll(async () => {
    ({ db, client } = await createTestDb());
    await seedDatabase(db, { withSample: true });
  });
  afterAll(async () => {
    await client.close();
  });

  it.each([
    ["Confirmed", "Confirmed"],
    ["Pending Confirmation", "Provisional"],
    ["Reversed", "Reversed"],
  ] as const)("shows a %s receipt as %s, with the five agreed fields only", async (stored, shown) => {
    const [row] = await db.select().from(receipts).where(eq(receipts.status, stored)).limit(1);
    const r = (await getPublicReceipt(db, row!.id))!;
    expect(Object.keys(r).sort()).toEqual(["amount", "datePaid", "payer", "receiptNo", "status"]);
    expect(r).toMatchObject({ receiptNo: row!.receiptNo, payer: row!.payerName, status: shown });
  });

  it("finds nothing by receipt number, junk or an unknown id", async () => {
    const [row] = await db.select().from(receipts).limit(1);
    for (const id of [row!.receiptNo, "1", "' or 1=1 --", "3f0c1f0a-6a55-4a4e-9d3e-0f6f6d1c2b3a"]) {
      expect(await getPublicReceipt(db, id)).toBeNull();
    }
  });

  it("opens only /verify and /sign-in to signed-out visitors", () => {
    expect(PUBLIC_PATHS).toEqual(["/sign-in", "/verify"]);
    const open = (path: string) =>
      authConfig.callbacks.authorized({
        auth: null,
        request: { nextUrl: new URL(path, "https://register.example") },
      } as never);
    expect(open("/verify/abc")).toBe(true);
    for (const path of ["/", "/register/abc", "/print/receipts/abc", "/print/receipts/abc/pdf", "/verifyx"]) {
      expect(open(path)).toBe(false);
    }
  });
});
