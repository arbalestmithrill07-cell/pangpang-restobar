import { toast } from "sonner";

/** Warns staff when an order pushed stock to zero or below (sale still goes through). */
export function warnLowStock(result: { lowStock: string[] } | null | undefined) {
  if (!result || result.lowStock.length === 0) return;
  toast.warning(`Out of stock in inventory: ${result.lowStock.join(", ")}`, {
    description: "The order was saved. Please restock or recount.",
  });
}
