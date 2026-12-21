import { describe, expect, it, vi } from "vitest";

// jsdom can't load images; skip the logo so PDF generation runs offline
vi.mock("./core.ts", async (importOriginal) => {
  const mod = await importOriginal<typeof import("./core.ts")>();
  return { ...mod, loadLogo: () => Promise.resolve(null) };
});

const { buildReceipt } = await import("./receipt.ts");
const { addStats, addTable, finishReport, startReport } = await import("./report.ts");
const { clean, pdfPeso } = await import("./core.ts");

describe("clean", () => {
  it("replaces symbols the built-in PDF fonts can't draw", () => {
    expect(clean("₱390 – Senior/PWD 20% (1 of 2) · note ✓")).toBe("PHP 390 - Senior/PWD 20% (1 of 2) · note ");
  });
});

describe("buildReceipt", () => {
  it("prints line items, discount, total and change for a paid bill", async () => {
    const doc = await buildReceipt({
      orderId: "k17ckg8256293yr0s28ydxad4x8hfezd",
      label: "Table 3",
      guests: 2,
      status: "paid",
      openedAt: "2026-11-02T10:00:00.000Z",
      closedAt: "2026-11-02T11:00:00.000Z",
      servedBy: "Ana",
      lines: [
        { name: "Pork Sisig", variantLabel: "With Egg", quantity: 2, unitPrice: 32000 },
        { name: "Calamares", variantLabel: "", quantity: 1, unitPrice: 32000, note: "extra sauce" },
      ],
      subtotal: 96000,
      discountLabel: "Senior/PWD 20% (1 of 2)",
      discountAmount: 9600,
      total: 86400,
      payment: { methodLabel: "Cash", tendered: 100000, change: 13600 },
    });
    const text = doc.output();
    for (const s of ["OFFICIAL RECEIPT", "Pork Sisig \\(With Egg\\)", "640.00", "-96.00", "PHP 864.00", "Change", "136.00"]) {
      expect(text).toContain(s);
    }
  });

  it("marks an open bill as not an official receipt", async () => {
    const doc = await buildReceipt({
      orderId: "abc",
      label: "Table 1",
      guests: 1,
      status: "open",
      openedAt: "2026-11-02T10:00:00.000Z",
      servedBy: "Ana",
      lines: [{ name: "Nachos", variantLabel: "", quantity: 1, unitPrice: 36000 }],
      subtotal: 36000,
      discountAmount: 0,
      total: 36000,
    });
    const text = doc.output();
    expect(text).toContain("This is not an official receipt.");
    expect(text).not.toContain("OFFICIAL RECEIPT");
  });
});

describe("report", () => {
  it("paginates long tables and numbers every page", async () => {
    const r = await startReport("Inventory Report", "Today");
    addStats(r, [{ label: "Items", value: "120" }]);
    addTable(r, {
      title: "All items",
      head: ["Item", "Qty"],
      body: Array.from({ length: 120 }, (_, i) => [`Item ${i}`, String(i)]),
      foot: [["Total", pdfPeso(12345)]],
    });
    const doc = finishReport(r);
    const pages = doc.getNumberOfPages();
    expect(pages).toBeGreaterThan(1);
    expect(doc.output()).toContain(`Page ${pages} of ${pages}`);
  });
});
