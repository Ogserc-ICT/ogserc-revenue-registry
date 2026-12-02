import { readFileSync } from "node:fs";
import path from "node:path";
import { Font } from "@react-pdf/renderer";

// Never split words across lines ("col-lected"); wrap whole words only.
Font.registerHyphenationCallback((word) => [word]);

// Official receipt fonts (DejaVu, free licence in public/fonts/dejavu). They have the ₦ sign; Helvetica doesn't.
const dejavu = (file: string) => path.join(process.cwd(), "public", "fonts", "dejavu", file);
Font.register({
  family: "DejaVu Serif",
  fonts: [
    { src: dejavu("DejaVuSerif.ttf") },
    { src: dejavu("DejaVuSerif-Bold.ttf"), fontWeight: 700 },
    { src: dejavu("DejaVuSerif-Italic.ttf"), fontStyle: "italic" },
  ],
});
Font.register({
  family: "DejaVu Sans",
  fonts: [{ src: dejavu("DejaVuSans.ttf") }, { src: dejavu("DejaVuSans-Bold.ttf"), fontWeight: 700 }],
});

/** The OGSERC wordmark (687 x 160), used on the official receipt. */
let wordmarkData: { data: Buffer; format: "png" } | undefined;
export function pdfWordmark() {
  wordmarkData ??= { data: readFileSync(path.join(process.cwd(), "public", "brand", "ogserc-wordmark.png")), format: "png" };
  return wordmarkData;
}

/**
 * The logo as file data: react-pdf treats a bare path as a URL to fetch. Read once per process.
 * ogserc-logo.png is 1920 x 1038, so show it at about 100 x 54.
 */
let logoData: { data: Buffer; format: "png" } | undefined;
export function pdfLogo() {
  logoData ??= { data: readFileSync(path.join(process.cwd(), "public", "brand", "ogserc-logo.png")), format: "png" };
  return logoData;
}
