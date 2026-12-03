import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { StatusPill } from "@/components/ui/misc";
import { db } from "@/db";
import { getPublicReceipt, type PublicReceipt } from "@/lib/receipt-verify";

export const metadata: Metadata = { title: "Receipt check", referrer: "no-referrer" };
// A receipt can be reversed at any time: always read the current status.
export const dynamic = "force-dynamic";

const TONE = { Confirmed: "emerald", Provisional: "amber", Reversed: "rose" } as const;
const MEANING: Record<PublicReceipt["status"], string> = {
  Confirmed: "OGSERC Finance has confirmed this payment.",
  Provisional: "OGSERC Finance has not confirmed this payment yet.",
  Reversed: "This receipt has been reversed and is not valid.",
};

/** Public: the receipt's QR code opens this page, with no sign-in (BUILD_SPEC 7.2). */
export default async function VerifyReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const r = await getPublicReceipt(db, (await params).id);
  if (!r) notFound();
  const rows = [
    ["Receipt number", r.receiptNo],
    ["Payer", r.payer],
    ["Amount", r.amount],
    ["Date paid", r.datePaid],
  ];
  return (
    <AuthFrame>
      <h1 className="text-lg font-semibold">Receipt check</h1>
      <div className="mt-3">
        <StatusPill tone={TONE[r.status]}>{r.status}</StatusPill>
      </div>
      <p className="mt-2 text-base">{MEANING[r.status]}</p>
      <dl className="mt-5 divide-y divide-border border-y border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="py-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-0.5 text-base font-medium break-words tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">These details should match the receipt you hold. If they don&apos;t, contact OGSERC.</p>
    </AuthFrame>
  );
}
