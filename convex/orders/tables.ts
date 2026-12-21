import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "../_generated/server";
import { requireAdmin, requireApproved } from "../lib/auth";
import { cleanName } from "../menu/validation";
import { cleanGuests, newOrderFields, notFound } from "./helpers";

const MAX_TABLES = 100;

/** Table board: every table plus a summary of its open bill. */
export const listBoard = query({
  args: {},
  handler: async (ctx) => {
    await requireApproved(ctx);
    const tables = await ctx.db.query("diningTables").withIndex("by_sortOrder").take(MAX_TABLES);
    return await Promise.all(
      tables.map(async (table) => {
        const order = table.activeOrderId ? await ctx.db.get("orders", table.activeOrderId) : null;
        return {
          _id: table._id,
          name: table.name,
          order:
            order && order.status === "open"
              ? {
                  _id: order._id,
                  guests: order.guests,
                  itemCount: order.itemCount,
                  total: order.total,
                  openedAt: order.openedAt,
                  hasDiscount: order.discountAmount > 0,
                }
              : null,
        };
      }),
    );
  },
});

export const openTable = mutation({
  args: { tableId: v.id("diningTables"), guests: v.number() },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const table = await ctx.db.get("diningTables", args.tableId);
    if (!table) notFound("Table");
    if (table.activeOrderId) {
      throw new ConvexError({ message: `${table.name} is already occupied`, code: "CONFLICT" });
    }
    const orderId = await ctx.db.insert(
      "orders",
      newOrderFields({
        kind: "dine_in",
        tableId: table._id,
        label: table.name,
        guests: cleanGuests(args.guests),
        openedBy: user._id,
      }),
    );
    await ctx.db.patch("diningTables", table._id, { activeOrderId: orderId });
    return orderId;
  },
});

export const createTable = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const last = await ctx.db.query("diningTables").withIndex("by_sortOrder").order("desc").first();
    return await ctx.db.insert("diningTables", {
      name: cleanName(args.name, "Table name", 30),
      sortOrder: (last?.sortOrder ?? 0) + 1,
    });
  },
});

export const renameTable = mutation({
  args: { tableId: v.id("diningTables"), name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const table = await ctx.db.get("diningTables", args.tableId);
    if (!table) notFound("Table");
    const name = cleanName(args.name, "Table name", 30);
    await ctx.db.patch("diningTables", table._id, { name });
    // Keep the seated bill (and its printed receipt) in sync with the new name.
    // Paid bills keep the name they were paid under.
    if (table.activeOrderId) {
      const order = await ctx.db.get("orders", table.activeOrderId);
      if (order && order.status === "open") {
        await ctx.db.patch("orders", order._id, { label: name });
      }
    }
    return null;
  },
});

export const deleteTable = mutation({
  args: { tableId: v.id("diningTables") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const table = await ctx.db.get("diningTables", args.tableId);
    if (!table) notFound("Table");
    if (table.activeOrderId) {
      throw new ConvexError({ message: "Finish this table's bill first", code: "CONFLICT" });
    }
    // Past bills keep their label, so the table can be removed safely
    await ctx.db.delete("diningTables", table._id);
    return null;
  },
});

/** Creates Table 1-12 if there are no tables yet. Safe to re-run. */
export const seedTables = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (await ctx.db.query("diningTables").first()) return { seeded: false };
    for (let i = 1; i <= 12; i++) {
      await ctx.db.insert("diningTables", { name: `Table ${i}`, sortOrder: i });
    }
    return { seeded: true };
  },
});
