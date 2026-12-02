"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { type ActionResult, toActionError, UserFacingError } from "@/lib/action-result";
import { actorOf, requireAction } from "@/lib/session";
import { MAX_SIGNATURE_BYTES } from "@/lib/signature-limits";
import { removeSignature, uploadSignature } from "@/lib/signature-service";

/** Admin and Finance. Stores the signatory's signature for receipts; audited. */
export async function uploadSignatureAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireAction("receiver.edit");
    const file = formData.get("signature");
    if (!(file instanceof File) || file.size === 0) throw new UserFacingError("Choose the signature image first.");
    if (file.size > MAX_SIGNATURE_BYTES) throw new UserFacingError("That image is too large. Use one under 500 KB.");
    if (formData.get("agreed") !== "on") {
      throw new UserFacingError("Confirm that the signatory has agreed to their signature being printed.");
    }
    await uploadSignature(db, actorOf(user), new Uint8Array(await file.arrayBuffer()));
    revalidatePath("/admin/receiver-details");
    return { ok: true, message: "Signature saved" };
  } catch (err) {
    return toActionError(err);
  }
}

/** Admin and Finance. Receipts go back to a blank signature line; audited. */
export async function removeSignatureAction(): Promise<ActionResult> {
  try {
    const user = await requireAction("receiver.edit");
    await removeSignature(db, actorOf(user));
    revalidatePath("/admin/receiver-details");
    return { ok: true, message: "Signature removed" };
  } catch (err) {
    return toActionError(err);
  }
}
