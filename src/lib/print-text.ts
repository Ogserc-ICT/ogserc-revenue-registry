import { formatNairaShort, toDecimal } from "./money";

/** The receipt format's version, printed top right and in the border microtext. Raise it when the format changes. */
export const RECEIPT_VERSION = "2026.1";
export const RECEIPT_MICROTEXT = Array(8).fill(`OGSERC OFFICIAL RECEIPT OF PAYMENT ${RECEIPT_VERSION}`).join("   ");

/** Line under the title and the note at the foot. Only a confirmed receipt may say Finance confirmed it. */
export function receiptWording(status: "Pending Confirmation" | "Confirmed" | "Reversed"): { subtitle: string; note: string } {
  if (status === "Confirmed") {
    return {
      subtitle: "Payment received by the Commission and confirmed by Finance",
      note:
        "This receipt acknowledges a payment to the Commission, confirmed by Finance against the bank / Remita record. " +
        "It is evidence of payment only: it is not a certificate of registration, a licence or a permit.",
    };
  }
  if (status === "Reversed") {
    return {
      subtitle: "REVERSED - NOT VALID",
      note: "This receipt has been reversed and is not valid. It is not evidence of payment.",
    };
  }
  return {
    subtitle: "Provisional - awaiting Finance confirmation",
    note:
      "This receipt is provisional. It is valid only once Finance has confirmed the payment against the bank / Remita record. " +
      "It is not a certificate of registration, a licence or a permit.",
  };
}

/**
 * Where the receipt's QR code points: the public receipt check. Null when the app runs on localhost: on a phone that address is
 * the phone itself, so the code would open a blank page.
 */
export function receiptQrUrl(base: string | undefined, id: string): string | null {
  if (!base) return null;
  const url = new URL(`/verify/${id}`, base);
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ? null : url.toString();
}

/** "Account as at …" for one charge (owner's decision, Dec 2026). Null when nothing was due. */
export function receiptAccountLine(due: string, confirmed: string, asAt: string): string | null {
  const d = toDecimal(due);
  if (d.lte(0)) return null;
  const balance = d.minus(confirmed);
  return (
    `Account as at ${asAt}: total due ${formatNairaShort(d)} · confirmed payments ${formatNairaShort(confirmed)}` +
    ` · balance ${formatNairaShort(balance.lt(0) ? 0 : balance)}`
  );
}

/** Purpose of payment on a demand notice, from the revenue head and period. */
export function purposeOfPayment(revenueHead: string, period: string | null | undefined): string {
  const p = period?.trim();
  return p ? `${revenueHead} for ${p}` : revenueHead;
}

/**
 * The short note under a notice's billed and outstanding figures. `asAt` is already formatted.
 * The notice doesn't list payments (owner's decision, Nov 2026), so the note says why the two differ.
 */
export function billedOutstandingNote(billed: string, outstanding: string, asAt: string): string {
  const b = toDecimal(billed);
  const o = toDecimal(outstanding);
  if (o.lte(0)) return `The amount billed has been paid in full, as confirmed by OGSERC up to ${asAt}.`;
  if (o.lt(b)) return `The amount outstanding is the amount billed less payments confirmed by OGSERC up to ${asAt}.`;
  return `No payment against this notice had been confirmed by OGSERC as at ${asAt}.`;
}

/** "Tel: 0803 … · Email: …" for the letterhead; blank parts are left out. */
export function contactLine(phone: string, email: string): string {
  return [phone.trim() && `Tel: ${phone.trim()}`, email.trim() && `Email: ${email.trim()}`].filter(Boolean).join("  ·  ");
}

/**
 * Font sizes (points) on the official receipt. The sample's size for ordinary text, smaller for
 * unusually long text, so the longest values the forms accept still fit on one sheet.
 */
export const receiptFit = {
  payer: (t: string) => (t.length > 60 ? 11 : 15),
  payerLine: (t: string) => (t.length > 130 ? 7 : 8.5),
  words: (t: string) => (t.length > 115 ? 8 : 10),
  value: (t: string) => (t.length > 110 ? 7.5 : 9),
};

/** The PDF renderer can't break a word, so a long unbroken reference gets line breaks of its own. */
export function breakLongWords(text: string, max = 24): string {
  return text.replace(new RegExp(`\\S{${max + 1},}`, "g"), (w) => w.match(new RegExp(`.{1,${max}}`, "gu"))!.join("\n"));
}
