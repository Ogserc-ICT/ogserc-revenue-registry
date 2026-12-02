import { Document, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { PRINT } from "@/lib/print-palette";
import { breakLongWords, RECEIPT_MICROTEXT, RECEIPT_VERSION, receiptFit } from "@/lib/print-text";
import type { ReceiptPrintData } from "@/lib/receipt-print";
import { pdfWordmark } from "./pdf-common";

/*
 * The official receipt as a PDF, A4 landscape, in the owner's approved format (sample of Dec 2026,
 * DESIGN.md 6). Positions and sizes are in points, measured from the sample. The on-screen page
 * (src/app/print/receipts/[id]/receipt-sheet.tsx) uses the same numbers: change both together.
 */
const SERIF = "DejaVu Serif";
const SANS = "DejaVu Sans";
const s = StyleSheet.create({
  page: { paddingTop: 40, paddingHorizontal: 58, fontFamily: SERIF, fontSize: 9, color: PRINT.receiptInk },
  outer: { position: "absolute", top: 12, left: 12, right: 12, bottom: 12, borderWidth: 5, borderColor: PRINT.receiptGold },
  inner: { position: "absolute", top: 20, left: 20, right: 20, bottom: 20, borderWidth: 0.8, borderColor: PRINT.receiptGreen },
  corner: { position: "absolute", width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: PRINT.receiptGold, backgroundColor: PRINT.receiptCream },
  micro: { position: "absolute", left: 30, fontFamily: SANS, fontSize: 3.2, color: PRINT.receiptGreen, opacity: 0.6 },
  logoMark: { position: "absolute", top: 330, left: 0, right: 0, alignItems: "center", opacity: 0.07 },
  stampBox: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  stamp: { fontSize: 88, fontWeight: 700, letterSpacing: 6, transform: "rotate(-25deg)" },
  top: { flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: PRINT.receiptGrey },
  centre: { textAlign: "center" },
  logo: { width: 96, height: 22.4, alignSelf: "center", marginTop: 9, marginBottom: 4.8 },
  org: { fontSize: 15, fontWeight: 700, color: PRINT.receiptGreen, textAlign: "center", textTransform: "uppercase" },
  orgLine: { marginTop: 1.2, fontSize: 8, color: PRINT.receiptGrey, textAlign: "center" },
  title: { marginTop: 6, fontSize: 27, fontWeight: 700, color: PRINT.receiptGold, textAlign: "center" },
  subtitle: { marginTop: 0.5, fontSize: 9.5, color: PRINT.receiptGreen, textAlign: "center" },
  lead: { fontSize: 11, fontStyle: "italic", textAlign: "center" },
  payer: { marginTop: 3, fontSize: 15, fontWeight: 700, color: PRINT.receiptGreen, textAlign: "center", textTransform: "uppercase" },
  payerLine: { marginTop: 2, fontSize: 8.5, fontWeight: 700, color: PRINT.receiptGrey, textAlign: "center" },
  amount: { marginTop: 2, fontFamily: SANS, fontSize: 20, fontWeight: 700, textAlign: "center" },
  words: { marginTop: 2, fontSize: 10, fontStyle: "italic", color: PRINT.receiptGreen, textAlign: "center" },
  table: { marginTop: 14, marginHorizontal: 40, flexDirection: "row", gap: 24 },
  column: { flex: 1 },
  row: { flexDirection: "row", paddingVertical: 3, borderBottomWidth: 0.7, borderBottomColor: PRINT.receiptGold },
  label: { width: 118, fontWeight: 700, color: PRINT.receiptGreen },
  value: { flex: 1 },
  account: { marginTop: 9, fontSize: 8.5, color: PRINT.receiptGrey, textAlign: "center" },
  foot: { marginTop: 14, height: 76, flexDirection: "row" },
  sign: { position: "absolute", left: 30, top: 0, width: 230 },
  signTop: { height: 37, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 0.8, borderBottomColor: PRINT.receiptInk },
  signImage: { width: 150, height: 36, objectFit: "contain", objectPosition: "left bottom" },
  finance: { position: "absolute", left: 399, top: 1, width: 74, height: 74, borderRadius: 37, borderWidth: 1, borderColor: PRINT.receiptGold, alignItems: "center", justifyContent: "center" },
  financeText: { fontSize: 7.5, fontWeight: 700, color: PRINT.receiptGold, textAlign: "center" },
  qr: { position: "absolute", left: 607, top: 12, width: 94, alignItems: "center" },
  qrText: { marginTop: 2, fontFamily: SANS, fontSize: 5.5, color: PRINT.receiptGrey },
  note: { marginTop: 14, fontSize: 7, lineHeight: 1.35, fontStyle: "italic", color: PRINT.receiptGrey, textAlign: "center" },
});

const CORNERS = [
  { top: 5, left: 5 },
  { top: 5, right: 5 },
  { bottom: 5, left: 5 },
  { bottom: 5, right: 5 },
];

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <View style={s.column}>
      {rows.map(([label, value]) => (
        <View key={label} style={s.row}>
          <Text style={s.label}>{label}</Text>
          <Text style={[s.value, { fontSize: receiptFit.value(value) }]}>{breakLongWords(value)}</Text>
        </View>
      ))}
    </View>
  );
}

export function ReceiptPdf({ data }: { data: ReceiptPrintData }) {
  const { r, signature, signatory } = data;
  const reversed = r.status === "Reversed";
  return (
    <Document title={`Receipt ${r.receiptNo}`} author={data.org.name}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.outer} />
        <View style={s.inner} />
        {CORNERS.map((c, i) => (
          <View key={i} style={[s.corner, c]} />
        ))}
        <Text style={[s.micro, { top: 25 }]}>{RECEIPT_MICROTEXT}</Text>
        <Text style={[s.micro, { top: 566.5 }]}>{RECEIPT_MICROTEXT}</Text>
        <View style={s.logoMark}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
          <Image src={pdfWordmark()} style={{ width: 300, height: 69.9 }} />
        </View>
        {data.watermark ? (
          <View style={s.stampBox}>
            <Text style={[s.stamp, { color: reversed ? PRINT.watermarkRed : PRINT.watermarkGrey }]}>{data.watermark}</Text>
          </View>
        ) : null}

        <View style={s.top}>
          <Text style={{ fontWeight: 700 }}>Receipt No.: {r.receiptNo}</Text>
          <Text>OGSERC Official Receipt  ·  Version {RECEIPT_VERSION}</Text>
        </View>

        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
        <Image src={pdfWordmark()} style={s.logo} />
        <Text style={s.org}>{data.org.name}</Text>
        <Text style={s.orgLine}>{data.org.line}</Text>
        <Text style={s.title}>OFFICIAL RECEIPT</Text>
        <Text style={[s.subtitle, reversed ? { color: PRINT.alert, fontWeight: 700 } : {}]}>{data.subtitle}</Text>

        <Text style={[s.lead, { marginTop: 12 }]}>Received from</Text>
        <Text style={[s.payer, { fontSize: receiptFit.payer(r.payerName) }]}>{r.payerName}</Text>
        <Text style={[s.payerLine, { fontSize: receiptFit.payerLine(data.payerLine) }]}>{data.payerLine}</Text>
        <Text style={[s.lead, { marginTop: 9 }]}>the sum of</Text>
        <Text style={[s.amount, reversed ? { textDecoration: "line-through" } : {}]}>{data.amount}</Text>
        <Text style={[s.words, { fontSize: receiptFit.words(data.amountWords) }]}>({data.amountWords})</Text>

        <View style={s.table}>
          <Rows rows={data.left} />
          <Rows rows={data.right} />
        </View>
        <Text style={s.account}>{data.accountLine ?? " "}</Text>

        <View style={s.foot}>
          <View style={s.sign}>
            <View style={s.signTop}>
              {signature ? (
                // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img
                <Image
                  style={s.signImage}
                  src={{ data: signature.data, format: signature.mimeType === "image/png" ? "png" : "jpg" }}
                />
              ) : (
                <Text> </Text>
              )}
              <Text style={{ fontSize: 8.5, color: PRINT.receiptGrey, paddingBottom: 3 }}>{signature?.date || " "}</Text>
            </View>
            <Text style={{ marginTop: 4, fontSize: 10.5, fontWeight: 700 }}>{signatory.name || " "}</Text>
            <Text>{signatory.designation || " "}</Text>
            <Text style={{ fontSize: 8, color: PRINT.receiptGrey }}>For: {data.org.name}</Text>
          </View>
          <View style={s.finance}>
            <Text style={s.financeText}>FINANCE</Text>
            <Text style={s.financeText}>STAMP</Text>
          </View>
          {data.qr ? (
            <View style={s.qr}>
              <Svg viewBox={`0 0 ${data.qr.size} ${data.qr.size}`} style={{ width: 54, height: 54 }}>
                <Path d={data.qr.path} fill={PRINT.ink} />
              </Svg>
              <Text style={s.qrText}>Scan to verify (OGSERC staff)</Text>
            </View>
          ) : null}
        </View>

        <Text style={s.note}>
          {data.note} {data.printed}
        </Text>
      </Page>
    </Document>
  );
}
