import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Id } from "../_generated/dataModel.d.ts";
import type { MutationCtx } from "../_generated/server";
import type { Variant } from "../menu/validation";
import { cleanQuantity, cleanText } from "./validation";

export const autoStockValidator = v.object({
  unit: v.string(),
  lowStockAt: v.number(),
});
export type AutoStock = Infer<typeof autoStockValidator>;

// Inventory is small (a restaurant's stock room), read in one bounded query
const MAX_INVENTORY = 500;
const MAX_NAME = 60;

/** "Calamares" for a single size, "Sisig (Large)" when the item has several sizes. */
export function stockNameFor(itemName: string, label: string, multi: boolean): string {
  const name = multi && label ? `${itemName} (${label})` : itemName;
  return name.slice(0, MAX_NAME).trim();
}

/**
 * Registers every size that has no stock link as its own inventory item
 * (1 used per serving). Reuses an existing item with the same name so
 * re-saving never creates duplicates.
 */
export async function autoLinkVariants(
  ctx: MutationCtx,
  itemName: string,
  variants: Variant[],
  opts: AutoStock,
): Promise<Variant[]> {
  if (variants.every((vr) => vr.ingredients && vr.ingredients.length > 0)) return variants;
  const unit = cleanText(opts.unit, "Unit", 20);
  const lowStockAt = cleanQuantity(opts.lowStockAt, "Low-stock level", { positive: false });

  const inventory = await ctx.db.query("inventoryItems").take(MAX_INVENTORY);
  const byName = new Map<string, Id<"inventoryItems">>(inventory.map((i) => [i.name.toLowerCase(), i._id]));
  const multi = variants.length > 1;

  const result: Variant[] = [];
  for (const vr of variants) {
    if (vr.ingredients && vr.ingredients.length > 0) {
      result.push(vr);
      continue;
    }
    const name = stockNameFor(itemName, vr.label, multi);
    const key = name.toLowerCase();
    let stockId = byName.get(key);
    if (!stockId) {
      stockId = await ctx.db.insert("inventoryItems", { name, unit, quantity: 0, lowStockAt });
      byName.set(key, stockId);
    }
    result.push({ ...vr, ingredients: [{ inventoryItemId: stockId, quantity: 1 }] });
  }
  return result;
}
