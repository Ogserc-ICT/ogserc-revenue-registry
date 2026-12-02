import "server-only";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { demandNotices, payers } from "@/db/schema";
import { formatLongDate, lagosToday } from "./dates";
import { getDemandNotice } from "./dn-service";
import { formatNairaShort } from "./money";
import { receiptAccountLine, receiptWording } from "./print-text";
import { getReceipt, type ReceiptRecord } from "./receipt-service";
import { getSettings } from "./settings-server";
import { getActiveSignature, signaturePrints } from "./signature-service";
import { amountInWords } from "./words";

type Row = [label: string, value: string];

/** Everything the receipt shows, already worded, so the page and the PDF can't drift apart. */
export interface ReceiptPrintData {
  r: Pick<ReceiptRecord, "id" | "receiptNo" | "payerName" | "status">;
  org: { name: string; line: string };
  subtitle: string;
  payerLine: string;
  amount: string;
  amountWords: string;
  left: Row[];
  right: Row[];
  /** This charge only: the demand notice, or the receipt's own amount due. */
  accountLine: string | null;
  signatory: { name: string; designation: string };
  /** On every receipt, and only the current signatory's own signature. The date is the confirmation date, if any. */
  signature: { data: Buffer; mimeType: string; date: string } | null;
  /** SVG path of the QR code's dark modules, in a size x size box. */
  qr: { size: number; path: string } | null;
  note: string;
  printed: string;
  watermark: "PROVISIONAL" | "REVERSED" | null;
}

/** QR code opening the receipt in the register. Staff must sign in to see it. */
function verifyQr(id: string): ReceiptPrintData["qr"] {
  const base = process.env.AUTH_URL;
  if (!base) return null;
  const { modules } = QRCode.create(new URL(`/register/${id}`, base).toString(), { errorCorrectionLevel: "M" });
  let path = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { size: modules.size, path };
}

async function accountLine(r: ReceiptRecord, today: string): Promise<string | null> {
  if (r.status === "Reversed") return null;
  const asAt = formatLongDate(today);
  if (!r.dnNo) return receiptAccountLine(r.amountDue, r.status === "Confirmed" ? r.amountPaid : "0", asAt);
  const [ref] = await db.select({ id: demandNotices.id }).from(demandNotices).where(eq(demandNotices.dnNo, r.dnNo));
  const dn = ref ? await getDemandNotice(db, ref.id, today) : null;
  return dn && !dn.cancelled ? receiptAccountLine(dn.amountBilled, dn.paidToDate, asAt) : null;
}

/** The official receipt in the owner's approved format (sample of Dec 2026, BUILD_SPEC 4.10). */
export async function getReceiptPrintData(id: string): Promise<ReceiptPrintData | null> {
  const r = await getReceipt(db, id);
  if (!r) return null;
  const today = lagosToday();
  const [s, [payer], account, signature] = await Promise.all([
    getSettings(),
    db.select({ licenceNo: payers.licenceNo, address: payers.address }).from(payers).where(eq(payers.payerId, r.payerId)),
    accountLine(r, today),
    getActiveSignature(db),
  ]);
  const confirmed = r.status === "Confirmed";
  const confirmedOn = r.confirmedAt ? formatLongDate(lagosToday(r.confirmedAt)) : "";
  const period = r.period?.trim();
  const address = payer?.address?.trim();
  const wording = receiptWording(r.status);
  return {
    r: { id: r.id, receiptNo: r.receiptNo, payerName: r.payerName, status: r.status },
    org: { name: s.orgName, line: [s.addressLine.trim(), s.orgEmail.trim()].filter(Boolean).join(" · ") },
    subtitle: wording.subtitle,
    payerLine: `Payer ID ${r.payerId}${address ? ` of ${address}` : ""}`,
    amount: formatNairaShort(r.amountPaid),
    amountWords: amountInWords(r.amountPaid),
    left: [
      ["Being payment for", `${r.revenueHead} (${r.revenueCode})${period ? `, ${period}` : ""}`],
      ["Demand notice ref", r.dnNo ?? "—"],
      ["Licence / permit No.", payer?.licenceNo?.trim() || "—"],
      ["Date paid", formatLongDate(r.valueDate)],
    ],
    right: [
      ["Mode of payment", r.channel],
      ["RRR / bank reference", r.paymentRef],
      ["Confirmed by Finance", confirmed ? confirmedOn : r.status === "Reversed" ? "Reversed" : "Awaiting confirmation"],
      ["Verified by", confirmed ? (r.confirmedBy ?? "—") : "—"],
    ],
    accountLine: account,
    signatory: { name: s.signatoryName, designation: s.signatoryDesignation },
    signature:
      signature && signaturePrints(signature, s.signatoryName)
        ? { data: signature.image, mimeType: signature.mimeType, date: confirmedOn }
        : null,
    qr: verifyQr(r.id),
    note: wording.note,
    printed: `Quote the receipt number in any enquiry about this payment. Printed ${formatLongDate(today)}.`,
    watermark: r.status === "Pending Confirmation" ? "PROVISIONAL" : r.status === "Reversed" ? "REVERSED" : null,
  };
}
