import type { Metadata } from "next";
import { NoAccess } from "@/components/placeholder-page";
import { PageHeader } from "@/components/ui/misc";
import { db } from "@/db";
import { formatDateTime } from "@/lib/dates";
import { gatePage } from "@/lib/session";
import { getSettings } from "@/lib/settings-server";
import { getActiveSignature, signaturePrints } from "@/lib/signature-service";
import { ReceiverForm } from "./receiver-form";
import { SignaturePanel } from "./signature-panel";

export const metadata: Metadata = { title: "Receiver details" };

export default async function ReceiverDetailsPage() {
  const gate = await gatePage("receiver.edit");
  if (!gate.ok) return <NoAccess title="Receiver details" />;
  const [s, sig] = await Promise.all([getSettings(), getActiveSignature(db)]);
  return (
    <>
      <PageHeader
        title="Receiver details"
        description="OGSERC's details as printed on demand notices and receipts: who to pay, where, and who signs. Every change is audited."
      />
      <ReceiverForm
        initial={{
          orgName: s.orgName,
          addressLine: s.addressLine,
          orgPhone: s.orgPhone,
          orgEmail: s.orgEmail,
          paymentAccounts: s.paymentAccounts,
          dnPaymentInstructions: s.dnPaymentInstructions,
          latePaymentNote: s.latePaymentNote,
          signatoryName: s.signatoryName,
          signatoryDesignation: s.signatoryDesignation,
        }}
      />
      <SignaturePanel
        signatoryName={s.signatoryName}
        current={
          sig && {
            src: `data:${sig.mimeType};base64,${sig.image.toString("base64")}`,
            signatoryName: sig.signatoryName,
            uploadedBy: sig.uploadedBy,
            uploadedAt: formatDateTime(sig.uploadedAt),
            prints: signaturePrints("Confirmed", sig, s.signatoryName),
          }
        }
      />
    </>
  );
}
