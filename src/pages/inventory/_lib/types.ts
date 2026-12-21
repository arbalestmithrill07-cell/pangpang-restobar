import type { Doc } from "@/convex/_generated/dataModel.d.ts";

export type InventoryItem = Doc<"inventoryItems">;
export type StockMovement = Doc<"stockMovements">;
// Kinds staff record by hand; "sale" movements come from orders automatically
export type StockKind = Exclude<StockMovement["kind"], "sale">;

/** Strips floating-point noise, keeping at most 2 decimals. */
export function formatQty(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
}

export function isLow(item: InventoryItem): boolean {
  return item.quantity <= item.lowStockAt;
}
