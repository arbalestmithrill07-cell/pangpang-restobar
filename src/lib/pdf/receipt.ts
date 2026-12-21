import { jsPDF } from "jspdf";
import { format } from "date-fns";
import { BRAND_ADDRESS, BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand.ts";
import { PDF_COLORS, clean, loadLogo, pdfMoney } from "./core.ts";

export type ReceiptLine = { name: string; variantLabel: string; note?: string; quantity: number; unitPrice: number };

export type ReceiptData = {
  orderId: string;
  label: string;
  guests: number;
  status: "open" | "paid" | "voided";
  openedAt: string;
  closedAt?: string;
  servedBy: string;
  lines: ReceiptLine[];
  subtotal: number;
  discountLabel?: string;
  discountAmount: number;
  total: number;
  payment?: { methodLabel: string; tendered: number; change: number; reference?: string };
};

const WIDTH = 80;
const M = 5;
const RIGHT_X = WIDTH - M;
const LINE_H = 4;

/** Rough height so the receipt page fits its content (thermal paper is continuous). */
function estimateHeight(r: ReceiptData): number {
  const lineRows = r.lines.reduce((n, l) => n + 2 + (l.note ? 1 : 0) + Math.floor(l.name.length / 30), 0);
  return 95 + lineRows * LINE_H + (r.discountAmount ? LINE_H : 0) + (r.payment ? 4 * LINE_H : 0);
}

/** 80mm receipt for a table or event tab. Open bills print as a "Bill" (pre-payment check). */
export async function buildReceipt(r: ReceiptData): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: [WIDTH, Math.max(140, estimateHeight(r))] });
  const logo = await loadLogo();
  let y = 6;

  const center = (text: string, size: number, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const wrapped: string[] = doc.splitTextToSize(clean(text), WIDTH - M * 2);
    doc.text(wrapped, WIDTH / 2, y, { align: "center" });
    y += wrapped.length * size * 0.42 + 1;
  };
  const row = (left: string, right: string, size = 8.5, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.text(clean(left), M, y);
    doc.text(clean(right), RIGHT_X, y, { align: "right" });
    y += size * 0.45 + 0.8;
  };
  const dashed = () => {
    doc.setDrawColor(...PDF_COLORS.muted);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(M, y - 1, RIGHT_X, y - 1);
    doc.setLineDashPattern([], 0);
    y += 3;
  };

  doc.setTextColor(0, 0, 0);
  if (logo) {
    const h = 18;
    const w = h * logo.ratio;
    doc.addImage(logo.dataUrl, "PNG", (WIDTH - w) / 2, y, w, h);
    y += h + 4;
  }
  center(BRAND_NAME, 12, true);
  center(BRAND_TAGLINE, 7.5);
  center(BRAND_ADDRESS, 7.5);
  y += 2;

  const title = r.status === "paid" ? "OFFICIAL RECEIPT" : r.status === "voided" ? "VOIDED BILL" : "BILL";
  center(title, 11, true);
  dashed();

  const when = new Date(r.closedAt ?? r.openedAt);
  row(r.label, format(when, "MMM d, yyyy"), 8.5, true);
  row(`Guests: ${r.guests}`, format(when, "h:mm a"));
  row(`No. ${r.orderId.slice(-8).toUpperCase()}`, `Staff: ${r.servedBy}`.slice(0, 28), 7.5);
  dashed();

  for (const l of r.lines) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    const name = l.variantLabel ? `${l.name} (${l.variantLabel})` : l.name;
    const wrapped: string[] = doc.splitTextToSize(clean(name), WIDTH - M * 2 - 20);
    doc.text(wrapped, M, y);
    doc.text(pdfMoney(l.unitPrice * l.quantity), RIGHT_X, y, { align: "right" });
    y += wrapped.length * 3.8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(`  ${l.quantity} x ${pdfMoney(l.unitPrice)}`, M, y);
    y += 3.6;
    if (l.note) {
      doc.text(clean(`  Note: ${l.note}`), M, y, { maxWidth: WIDTH - M * 2 });
      y += 3.6;
    }
    y += 0.8;
  }
  dashed();

  const items = r.lines.reduce((n, l) => n + l.quantity, 0);
  row(`Subtotal (${items} item${items === 1 ? "" : "s"})`, pdfMoney(r.subtotal));
  if (r.discountAmount > 0) row(r.discountLabel ?? "Discount", `-${pdfMoney(r.discountAmount)}`);
  y += 1;
  row("TOTAL", `PHP ${pdfMoney(r.total)}`, 12, true);
  y += 1;

  if (r.payment) {
    dashed();
    row(`Paid by ${r.payment.methodLabel}`, pdfMoney(r.payment.tendered));
    if (r.payment.change > 0) row("Change", pdfMoney(r.payment.change), 8.5, true);
    if (r.payment.reference) row("Reference", r.payment.reference, 7.5);
  }
  dashed();
  y += 1;
  center(r.status === "open" ? "This is not an official receipt." : "Thank you! Salamat po!", 8.5, true);
  center("Please come again.", 7.5);
  return doc;
}
