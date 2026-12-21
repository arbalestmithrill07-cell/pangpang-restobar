import type { jsPDF } from "jspdf";
import { LOGO_URL } from "@/lib/brand.ts";

export type Rgb = [number, number, number];

/** Brand colors (sRGB approximations of the app theme). */
export const PDF_COLORS = {
  primary: [232, 112, 40],
  secondary: [30, 78, 160],
  palm: [24, 64, 48],
  text: [40, 30, 24],
  muted: [120, 105, 95],
  line: [225, 215, 200],
  sand: [250, 244, 232],
} satisfies Record<string, Rgb>;

/**
 * Built-in PDF fonts only cover Latin-1, so swap common symbols for safe
 * equivalents (the peso sign is written as "PHP").
 */
export function clean(text: string): string {
  return text
    .replace(/₱/g, "PHP ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\xFF\n]/g, "");
}

const NUMBER = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Centavos to "1,234.00". */
export function pdfMoney(centavos: number): string {
  return NUMBER.format(centavos / 100);
}

/** Centavos to "PHP 1,234.00". */
export function pdfPeso(centavos: number): string {
  return `PHP ${pdfMoney(centavos)}`;
}

export type LoadedImage = { dataUrl: string; ratio: number };

let logoPromise: Promise<LoadedImage | null> | null = null;

/** Loads the logo once as PNG (the CDN may serve AVIF/WebP, which jsPDF can't read). */
export function loadLogo(): Promise<LoadedImage | null> {
  logoPromise ??= new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve({ dataUrl: canvas.toDataURL("image/png"), ratio: img.naturalWidth / img.naturalHeight });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = LOGO_URL;
  });
  return logoPromise;
}

export type PdfMode = "print" | "download";

/** Opens the PDF with the print dialog, or saves it. Falls back to saving if pop-ups are blocked. */
export function deliverPdf(doc: jsPDF, filename: string, mode: PdfMode): void {
  if (mode === "download") {
    doc.save(filename);
    return;
  }
  doc.autoPrint();
  const url = doc.output("bloburl").toString();
  const win = window.open(url, "_blank");
  if (!win) doc.save(filename);
}

/** Safe filename fragment, e.g. "Table 3" -> "table-3". */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document";
}
