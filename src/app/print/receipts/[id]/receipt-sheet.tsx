import localFont from "next/font/local";
import type { CSSProperties } from "react";
import { RECEIPT_MICROTEXT, RECEIPT_VERSION, receiptFit } from "@/lib/print-text";
import type { ReceiptPrintData } from "@/lib/receipt-print";

// Not named serif/sans: next/font uses the name as the font family, and those are CSS keywords.
const dejavuSerif = localFont({
  src: [
    { path: "../../../../../public/fonts/dejavu/DejaVuSerif.ttf", weight: "400", style: "normal" },
    { path: "../../../../../public/fonts/dejavu/DejaVuSerif-Bold.ttf", weight: "700", style: "normal" },
    { path: "../../../../../public/fonts/dejavu/DejaVuSerif-Italic.ttf", weight: "400", style: "italic" },
  ],
  preload: false,
});
const dejavuSans = localFont({
  src: [
    { path: "../../../../../public/fonts/dejavu/DejaVuSans.ttf", weight: "400", style: "normal" },
    { path: "../../../../../public/fonts/dejavu/DejaVuSans-Bold.ttf", weight: "700", style: "normal" },
  ],
  preload: false,
});

/*
 * The sheet is an exact, scaled A4 landscape page: every length is in the PDF's points, turned
 * into a share of the sheet's width. So it looks the same on a phone, a laptop and paper.
 */
const PAGE_WIDTH = 841.89;
const pt = (n: number) => `${((n * 100) / PAGE_WIDTH).toFixed(4)}cqw`;
const GOLD = "var(--receipt-gold)";
const GREEN = "var(--receipt-green)";
const GREY = "var(--receipt-grey)";
const INK = "var(--receipt-ink)";

const text = (size: number, top = 0, more: CSSProperties = {}): CSSProperties => ({
  fontSize: pt(size),
  marginTop: pt(top),
  ...more,
});
const bold = { fontWeight: 700 };
const italic = { fontStyle: "italic" };

const CORNERS = [
  { top: pt(5), left: pt(5) },
  { top: pt(5), right: pt(5) },
  { bottom: pt(5), left: pt(5) },
  { bottom: pt(5), right: pt(5) },
];

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="min-w-0 flex-1">
      {rows.map(([label, value]) => (
        <div key={label} className="flex" style={{ padding: `${pt(3)} 0`, borderBottom: `${pt(0.7)} solid ${GOLD}` }}>
          <dt className="shrink-0" style={{ width: pt(118), color: GREEN, ...bold }}>
            {label}
          </dt>
          <dd className="min-w-0 flex-1 break-words" style={{ fontSize: pt(receiptFit.value(value)) }}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Official receipt in the owner's approved format (sample of Dec 2026, DESIGN.md 6): A4 landscape,
 * always light. PROVISIONAL watermark until confirmed, REVERSED once reversed. The PDF
 * (src/components/print/receipt-pdf.tsx) uses the same numbers: change both together.
 */
export function ReceiptSheet({ data }: { data: ReceiptPrintData }) {
  const { r, signature, signatory } = data;
  const reversed = r.status === "Reversed";
  return (
    <>
      {/* This page only: landscape, and the sheet draws its own margins. */}
      <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
      <div className="@container mx-auto my-6 w-full max-w-[297mm] print:my-0 print:w-[297mm]">
        <article
          className={`print-sheet receipt-sheet relative w-full overflow-hidden bg-surface ${dejavuSerif.className}`}
          style={{ height: pt(595), padding: `${pt(40)} ${pt(58)} 0`, fontSize: pt(9), lineHeight: 1.164, color: INK }}
        >
          <div aria-hidden>
            <div className="absolute" style={{ inset: pt(12), border: `${pt(5)} solid ${GOLD}` }} />
            <div className="absolute" style={{ inset: pt(20), border: `${pt(0.8)} solid ${GREEN}` }} />
            {CORNERS.map((c, i) => (
              <div
                key={i}
                className="absolute rounded-full"
                style={{ ...c, width: pt(22), height: pt(22), border: `${pt(2)} solid ${GOLD}`, background: "var(--receipt-cream)" }}
              />
            ))}
            {[25, 566.5].map((top) => (
              <p
                key={top}
                className={`absolute whitespace-pre ${dejavuSans.className}`}
                style={{ top: pt(top), left: pt(30), fontSize: pt(3.2), color: GREEN, opacity: 0.6 }}
              >
                {RECEIPT_MICROTEXT}
              </p>
            ))}
            {/* eslint-disable-next-line @next/next/no-img-element -- scaled print artwork */}
            <img
              src="/brand/ogserc-wordmark.png"
              alt=""
              className="absolute left-1/2 max-w-none -translate-x-1/2"
              style={{ top: pt(330), width: pt(300), opacity: 0.07 }}
            />
          </div>
          {data.watermark && (
            <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span
                className={`-rotate-[25deg] select-none ${reversed ? "text-rose/35" : "text-slate/25"}`}
                style={{ fontSize: pt(88), letterSpacing: pt(6), ...bold }}
              >
                {data.watermark}
              </span>
            </div>
          )}

          <div className="relative text-center">
            <div className="flex justify-between" style={{ fontSize: pt(8.5), color: GREY }}>
              <p style={bold}>Receipt No.: {r.receiptNo}</p>
              <p className="whitespace-pre">
                OGSERC Official Receipt{"  ·  "}Version {RECEIPT_VERSION}
              </p>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element -- scaled print artwork */}
            <img
              src="/brand/ogserc-wordmark.png"
              alt="OGSERC"
              className="mx-auto block max-w-none"
              style={{ width: pt(96), height: pt(22.4), marginTop: pt(9), marginBottom: pt(4.8) }}
            />
            <p className="uppercase" style={text(15, 0, { color: GREEN, ...bold })}>
              {data.org.name}
            </p>
            <p style={text(8, 1.2, { color: GREY })}>{data.org.line}</p>
            <h1 style={text(27, 6, { color: GOLD, ...bold })}>OFFICIAL RECEIPT</h1>
            <p className={reversed ? "text-rose-text" : undefined} style={text(9.5, 0.5, reversed ? bold : { color: GREEN })}>
              {data.subtitle}
            </p>

            <p style={text(11, 12, italic)}>Received from</p>
            <p className="uppercase" style={text(receiptFit.payer(r.payerName), 3, { color: GREEN, ...bold })}>
              {r.payerName}
            </p>
            <p style={text(receiptFit.payerLine(data.payerLine), 2, { color: GREY, ...bold })}>{data.payerLine}</p>
            <p style={text(11, 9, italic)}>the sum of</p>
            <p className={`${dejavuSans.className} ${reversed ? "line-through" : ""}`} style={text(20, 2, bold)}>
              {data.amount}
            </p>
            <p style={text(receiptFit.words(data.amountWords), 2, { color: GREEN, ...italic })}>({data.amountWords})</p>

            <div className="flex text-left" style={{ margin: `${pt(14)} ${pt(40)} 0`, gap: pt(24) }}>
              <Rows rows={data.left} />
              <Rows rows={data.right} />
            </div>
            <p style={text(8.5, 9, { color: GREY, minHeight: "1.164em" })}>{data.accountLine}</p>

            <div className="relative text-left" style={{ marginTop: pt(14), height: pt(76) }}>
              <div className="absolute top-0" style={{ left: pt(30), width: pt(230) }}>
                <div
                  className="flex items-end justify-between"
                  style={{ height: pt(37), borderBottom: `${pt(0.8)} solid ${INK}` }}
                >
                  {signature && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- inline signature, never a public URL */}
                      <img
                        src={`data:${signature.mimeType};base64,${signature.data.toString("base64")}`}
                        alt={`Signature of ${signatory.name}`}
                        className="max-w-none object-contain object-left-bottom"
                        style={{ width: pt(150), height: pt(36) }}
                      />
                      <p className="whitespace-nowrap" style={{ fontSize: pt(8.5), color: GREY, paddingBottom: pt(3) }}>
                        {signature.date}
                      </p>
                    </>
                  )}
                </div>
                <p style={text(10.5, 4, { minHeight: "1.164em", ...bold })}>{signatory.name}</p>
                <p style={{ minHeight: "1.164em" }}>{signatory.designation}</p>
                <p style={text(8, 0, { color: GREY })}>For: {data.org.name}</p>
              </div>
              <div
                className="absolute flex flex-col items-center justify-center rounded-full"
                style={{ left: pt(399), top: pt(1), width: pt(74), height: pt(74), border: `${pt(1)} solid ${GOLD}`, color: GOLD, fontSize: pt(7.5), ...bold }}
              >
                <span>FINANCE</span>
                <span>STAMP</span>
              </div>
              {data.qr && (
                <div className="absolute flex flex-col items-center" style={{ left: pt(607), top: pt(12), width: pt(94) }}>
                  <svg
                    role="img"
                    aria-label="QR code that opens this receipt in the register"
                    viewBox={`0 0 ${data.qr.size} ${data.qr.size}`}
                    shapeRendering="crispEdges"
                    style={{ width: pt(54), height: pt(54) }}
                  >
                    <path d={data.qr.path} fill="black" />
                  </svg>
                  <p className={`whitespace-nowrap ${dejavuSans.className}`} style={text(5.5, 2, { color: GREY })}>
                    Scan to verify (OGSERC staff)
                  </p>
                </div>
              )}
            </div>

            <p style={text(7, 14, { color: GREY, lineHeight: 1.35, ...italic })}>
              {data.note} {data.printed}
            </p>
          </div>
        </article>
      </div>
    </>
  );
}
