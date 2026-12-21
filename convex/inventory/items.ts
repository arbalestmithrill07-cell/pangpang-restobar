import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "../_generated/server";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { requireAdmin } from "../lib/auth";
import { manualStockKindValidator } from "../schema";
import { unlinkFromMenu } from "./usage";
import { cleanQuantity, cleanReason, cleanText, cleanUnitCost, round2, spoilageCost } from "./validation";

// The inventory list is small (a restaurant's stock room), read in one bounded query
const MAX_ITEMS = 500;
const DELETE_BATCH = 500;
const MAX_DELETE_BATCHES = 8;

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("inventoryItems").withIndex("by_name").take(MAX_ITEMS);
  },
});

export const lowStockCount = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const items = await ctx.db.query("inventoryItems").take(MAX_ITEMS);
    return items.filter((i) => i.quantity <= i.lowStockAt).length;
  },
});

async function requireItem(ctx: MutationCtx, id: Id<"inventoryItems">) {
  const item = await ctx.db.get("inventoryItems", id);
  if (!item) throw new ConvexError({ message: "Inventory item not found", code: "NOT_FOUND" });
  return item;
}

async function assertNameFree(ctx: MutationCtx, name: string, exceptId?: Id<"inventoryItems">) {
  const items = await ctx.db.query("inventoryItems").take(MAX_ITEMS);
  const key = name.toLowerCase();
  if (items.some((i) => i._id !== exceptId && i.name.toLowerCase() === key)) {
    throw new ConvexError({ message: `"${name}" is already in your inventory`, code: "CONFLICT" });
  }
}

export const create = mutation({
  args: {
    name: v.string(),
    unit: v.string(),
    lowStockAt: v.number(),
    quantity: v.optional(v.number()),
    unitCost: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const name = cleanText(args.name, "Name", 60);
    const unit = cleanText(args.unit, "Unit", 20);
    const lowStockAt = cleanQuantity(args.lowStockAt, "Low-stock level", { positive: false });
    const quantity = cleanQuantity(args.quantity ?? 0, "Starting quantity", { positive: false });
    const unitCost = cleanUnitCost(args.unitCost);
    await assertNameFree(ctx, name);

    const itemId = await ctx.db.insert("inventoryItems", { name, unit, quantity, lowStockAt, unitCost });
    if (quantity > 0) {
      await ctx.db.insert("stockMovements", {
        inventoryItemId: itemId,
        kind: "in",
        change: quantity,
        balanceAfter: quantity,
        reason: "Starting stock",
        userId: user._id,
        userName: user.name ?? user.username ?? "Team member",
        at: new Date().toISOString(),
      });
    }
    return itemId;
  },
});

export const update = mutation({
  args: {
    itemId: v.id("inventoryItems"),
    name: v.string(),
    unit: v.string(),
    lowStockAt: v.number(),
    unitCost: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireItem(ctx, args.itemId);
    const name = cleanText(args.name, "Name", 60);
    const unit = cleanText(args.unit, "Unit", 20);
    const lowStockAt = cleanQuantity(args.lowStockAt, "Low-stock level", { positive: false });
    const unitCost = cleanUnitCost(args.unitCost);
    await assertNameFree(ctx, name, args.itemId);
    await ctx.db.patch("inventoryItems", args.itemId, { name, unit, lowStockAt, unitCost });
    return null;
  },
});

export const remove = mutation({
  args: { itemId: v.id("inventoryItems") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireItem(ctx, args.itemId);
    for (let batch = 0; batch < MAX_DELETE_BATCHES; batch++) {
      const movements = await ctx.db
        .query("stockMovements")
        .withIndex("by_inventoryItemId", (q) => q.eq("inventoryItemId", args.itemId))
        .take(DELETE_BATCH);
      for (const m of movements) {
        await ctx.db.delete("stockMovements", m._id);
      }
      if (movements.length < DELETE_BATCH) {
        await unlinkFromMenu(ctx, args.itemId);
        await ctx.db.delete("inventoryItems", args.itemId);
        return null;
      }
    }
    throw new ConvexError({
      message: "This item has too much history to delete at once",
      code: "BAD_REQUEST",
    });
  },
});

export const adjustStock = mutation({
  args: {
    itemId: v.id("inventoryItems"),
    kind: manualStockKindValidator,
    amount: v.number(),
    reason: v.optional(v.string()),
    // Spoilage only: cost per unit in centavos (defaults to the item's saved cost)
    unitCost: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const item = await requireItem(ctx, args.itemId);
    const amount = cleanQuantity(args.amount, "Amount", { positive: args.kind !== "adjust" });
    const reason = cleanReason(args.reason);
    const userName = user.name ?? user.username ?? "Team member";
    const at = new Date().toISOString();

    const balanceAfter =
      args.kind === "in"
        ? round2(item.quantity + amount)
        : args.kind === "out" || args.kind === "spoil"
          ? round2(item.quantity - amount)
          : amount;
    if (balanceAfter < 0) {
      throw new ConvexError({ message: "Not enough stock", code: "BAD_REQUEST" });
    }
    if (balanceAfter > 1_000_000) {
      throw new ConvexError({ message: "Quantity is too large", code: "BAD_REQUEST" });
    }

    let cost: number | undefined;
    if (args.kind === "spoil") {
      const unitCost = cleanUnitCost(args.unitCost ?? item.unitCost);
      if (unitCost === undefined) {
        throw new ConvexError({ message: "Enter the cost per unit to value the spoilage", code: "BAD_REQUEST" });
      }
      cost = spoilageCost(amount, unitCost);
      // Spoilage is money lost, so it is booked as an expense too
      if (cost > 0) {
        await ctx.db.insert("expenses", {
          category: "spoilage",
          description: reason ? `${item.name}: ${reason}` : `${item.name} spoiled`,
          amount: cost,
          spentAt: at,
          spoilage: { itemName: item.name, quantity: amount, unit: item.unit, unitCost },
          recordedBy: user._id,
          recordedByName: userName,
        });
      }
    }

    await ctx.db.patch("inventoryItems", args.itemId, { quantity: balanceAfter });
    await ctx.db.insert("stockMovements", {
      inventoryItemId: args.itemId,
      kind: args.kind,
      change: round2(balanceAfter - item.quantity),
      balanceAfter,
      reason,
      userId: user._id,
      userName,
      at,
      cost,
    });
    return balanceAfter;
  },
});

export const history = query({
  args: { itemId: v.id("inventoryItems"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db
      .query("stockMovements")
      .withIndex("by_inventoryItemId", (q) => q.eq("inventoryItemId", args.itemId))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});
