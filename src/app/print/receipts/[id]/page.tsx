import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { NoAccess } from "@/components/placeholder-page";
import { getReceiptPrintData } from "@/lib/receipt-print";
import { gatePage } from "@/lib/session";
import { PrintToolbar } from "../../print-toolbar";
import { ReceiptSheet } from "./receipt-sheet";

export const metadata: Metadata = { title: "Print receipt" };

export default async function PrintReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const gate = await gatePage("receipts.view");
  if (!gate.ok) return <NoAccess title="Print receipt" />;
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const data = await getReceiptPrintData(id.data);
  if (!data) notFound();

  return (
    <div className="paper min-h-dvh bg-surface-raised text-text print:min-h-0 print:bg-surface">
      <PrintToolbar backHref={`/register/${data.r.id}`} pdfHref={`/print/receipts/${data.r.id}/pdf`} />
      <ReceiptSheet data={data} />
    </div>
  );
}
