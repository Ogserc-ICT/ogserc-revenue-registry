import type { PGlite } from "@electric-sql/pglite";
import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { seedDatabase } from "@/db/seed";
import { auditLog, settings, signatureImages, users } from "@/db/schema";
import { AUDIT_ACTIONS, type AuditActor } from "@/lib/audit";
import { formatLongDate } from "@/lib/dates";
import { formatNairaShort } from "@/lib/money";
import { breakLongWords, receiptAccountLine, receiptQrUrl, receiptWording } from "@/lib/print-text";
import {
  getActiveSignature,
  removeSignature,
  signatureImageType,
  signaturePrints,
  uploadSignature,
} from "@/lib/signature-service";
import { createTestDb } from "./helpers/db";

/** A 1 x 1 PNG. */
const PNG = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);

describe("receipt wording", () => {
  it("only a confirmed receipt says Finance confirmed it", () => {
    expect(receiptWording("Confirmed").subtitle).toBe("Payment received by the Commission and confirmed by Finance");
    for (const status of ["Pending Confirmation", "Reversed"] as const) {
      const w = receiptWording(status);
      expect(`${w.subtitle} ${w.note}`).not.toMatch(/confirmed by Finance/);
    }
    expect(receiptWording("Reversed").note).toContain("not valid");
  });

  it("writes the account line for one charge, with no negative balance", () => {
    expect(receiptAccountLine("250000", "250000", "2 December 2026")).toBe(
      "Account as at 2 December 2026: total due ₦250,000 · confirmed payments ₦250,000 · balance ₦0",
    );
    expect(receiptAccountLine("1000.50", "400", "x")).toContain("balance ₦600.50");
    expect(receiptAccountLine("100", "150", "x")).toContain("balance ₦0");
    expect(receiptAccountLine("0", "150", "x")).toBeNull();
  });

  it("never prints a QR code that only opens on the computer that made it", () => {
    expect(receiptQrUrl("https://register.example", "abc")).toBe("https://register.example/register/abc");
    for (const base of ["http://localhost:3100", "http://127.0.0.1:3100", "http://[::1]:3100", "", undefined]) {
      expect(receiptQrUrl(base, "abc")).toBeNull();
    }
  });

  it("breaks a long reference without changing its characters", () => {
    const ref = "A".repeat(60);
    expect(breakLongWords(ref).split("\n").map((l) => l.length)).toEqual([24, 24, 12]);
    expect(breakLongWords(ref).replace(/\n/g, "")).toBe(ref);
    expect(breakLongWords("OGSERC/DN/2026/00003")).toBe("OGSERC/DN/2026/00003");
  });

  it("formats amounts and dates as on the sample", () => {
    expect(formatNairaShort("250000.00")).toBe("₦250,000");
    expect(formatNairaShort("250000.5")).toBe("₦250,000.50");
    expect(formatLongDate("2026-12-02")).toBe("2 December 2026");
    expect(formatLongDate(null)).toBe("");
  });
});

describe("signature rules", () => {
  it("prints only under the same person's name", () => {
    const sig = { signatoryName: "Ada Obi" };
    expect(signaturePrints(sig, " ada obi ")).toBe(true);
    expect(signaturePrints(sig, "Someone Else")).toBe(false);
    expect(signaturePrints(null, "Ada Obi")).toBe(false);
  });

  it("reads the image type from the bytes", () => {
    expect(signatureImageType(PNG)).toBe("image/png");
    expect(signatureImageType(new Uint8Array(Buffer.from("<svg onload='x'>".repeat(4))))).toBeNull();
  });
});

describe("signature storage", () => {
  let db: Db;
  let client: PGlite;
  let finance: AuditActor;

  beforeAll(async () => {
    ({ db, client } = await createTestDb());
    await seedDatabase(db, { withSample: false });
    const [u] = await db
      .insert(users)
      .values({ name: "Finance Officer", email: "fo@test", passwordHash: "x", roles: ["finance_officer"] })
      .returning({ id: users.id, name: users.name });
    finance = { id: u!.id, name: u!.name };
  });
  afterAll(async () => {
    await client.close();
  });

  const lastAudit = async () => (await db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(1))[0]!;

  it("refuses an upload while the signatory is still the placeholder", async () => {
    await expect(uploadSignature(db, finance, PNG)).rejects.toThrow("Save the signatory's name first");
    expect(await getActiveSignature(db)).toBeNull();
  });

  it("stores, replaces and removes, keeping old rows and auditing each", async () => {
    await db.update(settings).set({ signatoryName: "Ada Obi" }).where(eq(settings.id, 1));
    await uploadSignature(db, finance, PNG);
    const first = await getActiveSignature(db);
    expect(first).toMatchObject({ signatoryName: "Ada Obi", mimeType: "image/png", uploadedBy: "Finance Officer" });
    expect(Buffer.from(first!.image).equals(Buffer.from(PNG))).toBe(true);
    expect(await lastAudit()).toMatchObject({ action: AUDIT_ACTIONS.signatureUploaded, reference: "Ada Obi" });

    await uploadSignature(db, finance, PNG);
    expect((await getActiveSignature(db))!.id).not.toBe(first!.id);
    expect((await lastAudit()).details).toMatchObject({ replaced: { id: first!.id } });

    await removeSignature(db, finance);
    expect(await getActiveSignature(db)).toBeNull();
    expect((await lastAudit()).action).toBe(AUDIT_ACTIONS.signatureRemoved);
    expect(await db.select().from(signatureImages)).toHaveLength(2);
    await expect(removeSignature(db, finance)).rejects.toThrow("no signature to remove");
  });

  it("refuses files that aren't PNG or JPEG, and oversized ones", async () => {
    await expect(uploadSignature(db, finance, new Uint8Array(100))).rejects.toThrow("PNG or JPEG");
    await expect(uploadSignature(db, finance, new Uint8Array(500_001))).rejects.toThrow("too large");
  });
});
