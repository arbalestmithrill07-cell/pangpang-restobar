import { jsPDF } from "jspdf";
import { autoTable, type RowInput, type Styles } from "jspdf-autotable";
import { format } from "date-fns";
import { BRAND_ADDRESS, BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand.ts";
import { PDF_COLORS, clean, loadLogo, type Rgb } from "./core.ts";

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;

export type ReportDoc = { doc: jsPDF; y: number };

/** Starts an A4 report with the branded header. */
export async function startReport(title: string, subtitle: string): Promise<ReportDoc> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = await loadLogo();

  doc.setFillColor(...PDF_COLORS.palm);
  doc.rect(0, 0, PAGE_W, 30, "F");
  doc.setFillColor(...PDF_COLORS.primary);
  doc.rect(0, 30, PAGE_W, 1.5, "F");

  let textX = MARGIN;
  if (logo) {
    const h = 20;
    doc.addImage(logo.dataUrl, "PNG", MARGIN, 5, h * logo.ratio, h);
    textX = MARGIN + h * logo.ratio + 4;
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(BRAND_NAME, textX, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(clean(`${BRAND_TAGLINE}  |  ${BRAND_ADDRESS}`), textX, 20);

  doc.setTextColor(...PDF_COLORS.text);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(clean(title), MARGIN, 44);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text(clean(subtitle), MARGIN, 50);

  return { doc, y: 57 };
}

function ensureSpace(r: ReportDoc, needed: number) {
  if (r.y + needed > PAGE_H - 18) {
    r.doc.addPage();
    r.y = 18;
  }
}

/** A row of summary boxes, e.g. totals. */
export function addStats(r: ReportDoc, stats: { label: string; value: string }[]) {
  const perRow = Math.min(stats.length, 4);
  const gap = 3;
  const w = (CONTENT_W - gap * (perRow - 1)) / perRow;
  const h = 17;
  stats.forEach((s, i) => {
    const col = i % perRow;
    if (col === 0) ensureSpace(r, h + 2);
    const x = MARGIN + col * (w + gap);
    const highlight = i === stats.length - 1;
    const white: Rgb = [255, 255, 255];
    r.doc.setFillColor(...(highlight ? PDF_COLORS.primary : PDF_COLORS.sand));
    r.doc.roundedRect(x, r.y, w, h, 2, 2, "F");
    r.doc.setTextColor(...(highlight ? white : PDF_COLORS.muted));
    r.doc.setFont("helvetica", "normal");
    r.doc.setFontSize(7.5);
    r.doc.text(clean(s.label).toUpperCase(), x + 3, r.y + 5.5);
    r.doc.setTextColor(...(highlight ? white : PDF_COLORS.text));
    r.doc.setFont("helvetica", "bold");
    r.doc.setFontSize(12);
    r.doc.text(clean(s.value), x + 3, r.y + 12.5, { maxWidth: w - 6 });
    if (col === perRow - 1 || i === stats.length - 1) r.y += h + gap;
  });
  r.y += 3;
}

/** A titled table that paginates automatically. */
export function addTable(
  r: ReportDoc,
  opts: {
    title: string;
    head: string[];
    body: RowInput[];
    foot?: RowInput[];
    columnStyles?: Record<number, Partial<Styles>>;
    emptyText?: string;
  },
) {
  ensureSpace(r, 24);
  r.doc.setTextColor(...PDF_COLORS.secondary);
  r.doc.setFont("helvetica", "bold");
  r.doc.setFontSize(12);
  r.doc.text(clean(opts.title), MARGIN, r.y + 4);
  r.y += 7;

  const body = opts.body.length ? opts.body : [[{ content: opts.emptyText ?? "Nothing to show.", colSpan: opts.head.length }]];
  let finalY = r.y;
  autoTable(r.doc, {
    startY: r.y,
    margin: { left: MARGIN, right: MARGIN, top: 18, bottom: 18 },
    head: [opts.head.map(clean)],
    body: body.map((row) => (Array.isArray(row) ? row.map((c) => (typeof c === "string" ? clean(c) : c)) : row)),
    foot: opts.foot,
    showFoot: "lastPage",
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 2, textColor: PDF_COLORS.text, lineColor: PDF_COLORS.line },
    headStyles: { fillColor: PDF_COLORS.palm, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: PDF_COLORS.sand, textColor: PDF_COLORS.text, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [252, 249, 243] },
    columnStyles: opts.columnStyles,
    // The last page's cursor is where the table ends
    didDrawPage: (data) => {
      if (data.cursor) finalY = data.cursor.y;
    },
  });
  r.y = finalY + 8;
}

/** Adds page numbers and a generated-at footer to every page. */
export function finishReport(r: ReportDoc) {
  const pages = r.doc.getNumberOfPages();
  const stamp = format(new Date(), "MMM d, yyyy h:mm a");
  for (let i = 1; i <= pages; i++) {
    r.doc.setPage(i);
    r.doc.setDrawColor(...PDF_COLORS.line);
    r.doc.line(MARGIN, PAGE_H - 12, PAGE_W - MARGIN, PAGE_H - 12);
    r.doc.setFont("helvetica", "normal");
    r.doc.setFontSize(7.5);
    r.doc.setTextColor(...PDF_COLORS.muted);
    r.doc.text(`Generated ${stamp}`, MARGIN, PAGE_H - 7);
    r.doc.text(`Page ${i} of ${pages}`, PAGE_W - MARGIN, PAGE_H - 7, { align: "right" });
  }
  return r.doc;
}

export const RIGHT: Partial<Styles> = { halign: "right" };
export const CENTER: Partial<Styles> = { halign: "center" };
