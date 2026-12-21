import { format } from "date-fns";
import { RIGHT, addStats, addTable, finishReport, startReport } from "@/lib/pdf/report.ts";
import { formatQty, isLow, type InventoryItem } from "./types.ts";

export async function buildInventoryReport(items: InventoryItem[], lowOnly: boolean) {
  const list = (lowOnly ? items.filter(isLow) : items).slice().sort((a, b) => a.name.localeCompare(b.name));
  const low = items.filter(isLow).length;
  const r = await startReport(
    lowOnly ? "Low Stock Report" : "Inventory Report",
    `Stock count as of ${format(new Date(), "EEEE, MMMM d, yyyy h:mm a")}`,
  );
  addStats(r, [
    { label: "Items listed", value: String(list.length) },
    { label: "Healthy stock", value: String(items.length - low) },
    { label: "Low / out of stock", value: String(low) },
  ]);
  addTable(r, {
    title: lowOnly ? "Items to restock" : "All items",
    head: ["Item", "Unit", "On hand", "Low at", "Status", "Counted"],
    body: list.map((i) => [
      i.name,
      i.unit,
      formatQty(i.quantity),
      formatQty(i.lowStockAt),
      i.quantity <= 0 ? "OUT" : isLow(i) ? "LOW" : "OK",
      "",
    ]),
    columnStyles: { 2: RIGHT, 3: RIGHT, 4: { halign: "center", fontStyle: "bold" }, 5: { cellWidth: 24 } },
    emptyText: "Nothing is running low.",
  });
  return finishReport(r);
}
