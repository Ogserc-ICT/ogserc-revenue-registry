import { createHash } from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { settings, signatureImages } from "@/db/schema";
import { UserFacingError } from "./action-result";
import { type AuditActor, AUDIT_ACTIONS, writeAudit } from "./audit";

/** Under Next's 1 MB server-action body limit. */
export const MAX_SIGNATURE_BYTES = 500_000;
const MAX_SIDE = 4000;

export interface ActiveSignature {
  id: number;
  signatoryName: string;
  mimeType: string;
  image: Buffer;
  uploadedBy: string;
  uploadedAt: Date;
}

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The image type from the file's own bytes, never from its name. Null for anything but PNG or JPEG. */
export function signatureImageType(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  const b = Buffer.from(bytes);
  if (b.length <= 24) return null;
  if (b.subarray(0, 8).equals(PNG_HEADER)) {
    const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)];
    return w > 0 && h > 0 && w <= MAX_SIDE && h <= MAX_SIDE ? "image/png" : null;
  }
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : null;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A signature prints only on a confirmed receipt, and only under the name of the person it belongs to. */
export function signaturePrints(
  status: string,
  signature: { signatoryName: string } | null,
  signatoryName: string,
): boolean {
  return status === "Confirmed" && signature !== null && sameName(signature.signatoryName, signatoryName);
}

export async function getActiveSignature(db: Db): Promise<ActiveSignature | null> {
  const [row] = await db.select().from(signatureImages).where(isNull(signatureImages.removedAt)).limit(1);
  return row ?? null;
}

/** Stores the current signatory's signature, replacing any in use. Audited in the same transaction. */
export async function uploadSignature(db: Db, actor: AuditActor, bytes: Uint8Array): Promise<void> {
  if (bytes.length === 0) throw new UserFacingError("Choose the signature image first.");
  if (bytes.length > MAX_SIGNATURE_BYTES) throw new UserFacingError("That image is too large. Use one under 500 KB.");
  const mimeType = signatureImageType(bytes);
  if (!mimeType) throw new UserFacingError("Use a PNG or JPEG image, at most 4000 pixels on each side.");
  const sha256 = createHash("sha256").update(bytes).digest("hex");

  await db.transaction(async (tx) => {
    // The settings row is the lock: one upload or signatory change at a time.
    const [s] = await tx.select({ name: settings.signatoryName }).from(settings).where(eq(settings.id, 1)).for("update");
    const signatoryName = s?.name.trim() ?? "";
    if (!signatoryName || signatoryName.startsWith("[")) {
      throw new UserFacingError("Save the signatory's name first, then upload their signature.");
    }
    const replaced = await tx
      .update(signatureImages)
      .set({ removedAt: new Date(), removedById: actor.id, removedBy: actor.name })
      .where(isNull(signatureImages.removedAt))
      .returning({ id: signatureImages.id, signatoryName: signatureImages.signatoryName });
    const [row] = await tx
      .insert(signatureImages)
      .values({
        signatoryName,
        mimeType,
        image: Buffer.from(bytes),
        sha256,
        uploadedById: actor.id,
        uploadedBy: actor.name,
      })
      .returning({ id: signatureImages.id });
    await writeAudit(tx, {
      actor,
      action: AUDIT_ACTIONS.signatureUploaded,
      reference: signatoryName,
      details: { id: row!.id, sha256, signatoryAgreed: true, replaced: replaced[0] ?? null },
    });
  });
}

/** Stops the signature printing. The row is kept, marked removed. */
export async function removeSignature(db: Db, actor: AuditActor): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(signatureImages)
      .set({ removedAt: new Date(), removedById: actor.id, removedBy: actor.name })
      .where(isNull(signatureImages.removedAt))
      .returning({ id: signatureImages.id, signatoryName: signatureImages.signatoryName });
    if (!row) throw new UserFacingError("There is no signature to remove. Refresh the page.");
    await writeAudit(tx, {
      actor,
      action: AUDIT_ACTIONS.signatureRemoved,
      reference: row.signatoryName,
      details: { id: row.id },
    });
  });
}
