import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel.d.ts";
import type { MutationCtx } from "../_generated/server";
import { round2 } from "./validation";

export type Ingredient = { inventoryItemId: Id<"inventoryItems">; quantity: number };

export const MAX_INGREDIENTS = 20;
// Per serving, a sanity cap
const MAX_PER_SERVING = 10_000;

function badRequest(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

/** Validates a size's recipe: positive amounts, no repeats, items must exist. */
export async function cleanIngredients(
  ctx: MutationCtx,
  raw: Ingredient[] | undefined,
): Promise<Ingredient[] | undefined> {
  if (!raw || raw.length === 0) return undefined;
  if (raw.length > MAX_INGREDIENTS) badRequest(`Up to ${MAX_INGREDIENTS} stock items per size`);
  const seen = new Set<string>();
  const cleaned: Ingredient[] = [];
  for (const ing of raw) {
    if (!Number.isFinite(ing.quantity)) badRequest("Stock amounts must be valid numbers");
    const quantity = round2(ing.quantity);
    if (quantity <= 0) badRequest("Stock used per serving must be more than 0");
    if (quantity > MAX_PER_SERVING) badRequest("Stock used per serving is too large");
    if (seen.has(ing.inventoryItemId)) badRequest("The same stock item is listed twice");
    seen.add(ing.inventoryItemId);
    const item = await ctx.db.get("inventoryItems", ing.inventoryItemId);
    if (!item) throw new ConvexError({ message: "Inventory item not found", code: "NOT_FOUND" });
    cleaned.push({ inventoryItemId: ing.inventoryItemId, quantity });
  }
  return cleaned;
}

/**
 * Moves stock for a change in servings: positive servings take stock out,
 * negative servings put it back. Stock may go below zero (sale still allowed);
 * returns the names of items that are now at or below zero so staff are warned.
 */
export async function applyUsage(
  ctx: MutationCtx,
  args: {
    ingredients: Ingredient[] | undefined;
    servings: number;
    user: Doc<"users">;
    reason: string;
  },
): Promise<string[]> {
  if (!args.ingredients || args.servings === 0) return [];
  const short: string[] = [];
  const at = new Date().toISOString();
  const userName = args.user.name ?? args.user.username ?? "Team member";
  for (const ing of args.ingredients) {
    // Skip stock items deleted since the recipe was saved
    const item = await ctx.db.get("inventoryItems", ing.inventoryItemId);
    if (!item) continue;
    const change = round2(-ing.quantity * args.servings);
    const balanceAfter = round2(item.quantity + change);
    await ctx.db.patch("inventoryItems", item._id, { quantity: balanceAfter });
    await ctx.db.insert("stockMovements", {
      inventoryItemId: item._id,
      kind: "sale",
      change,
      balanceAfter,
      reason: args.reason,
      userId: args.user._id,
      userName,
      at,
    });
    if (change < 0 && balanceAfter <= 0) short.push(item.name);
  }
  return short;
}

// The whole menu is small, read in one bounded query
const MAX_MENU_ITEMS = 2000;

/** Drops a deleted stock item from every menu recipe so no size points at a missing item. */
export async function unlinkFromMenu(ctx: MutationCtx, inventoryItemId: Id<"inventoryItems">) {
  const items = await ctx.db.query("menuItems").take(MAX_MENU_ITEMS);
  for (const item of items) {
    const uses = item.variants.some((vr) => vr.ingredients?.some((i) => i.inventoryItemId === inventoryItemId));
    if (!uses) continue;
    const variants = item.variants.map(({ ingredients, ...vr }) => {
      const rest = ingredients?.filter((i) => i.inventoryItemId !== inventoryItemId);
      return rest && rest.length > 0 ? { ...vr, ingredients: rest } : vr;
    });
    await ctx.db.patch("menuItems", item._id, { variants });
  }
}

export function sameIngredients(a: Ingredient[] | undefined, b: Ingredient[] | undefined): boolean {
  const x = a ?? [];
  const y = b ?? [];
  return (
    x.length === y.length &&
    x.every((ing, i) => ing.inventoryItemId === y[i].inventoryItemId && ing.quantity === y[i].quantity)
  );
}
