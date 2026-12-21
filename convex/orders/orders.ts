import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel.d.ts";
import { requireAdmin, requireApproved } from "../lib/auth";
import { discountValidator, paymentMethodValidator } from "../schema";
import {
  MAX_LINES_PER_ORDER,
  cleanGuests,
  getOrderLines,
  notFound,
  recalcOrder,
  requireOpenOrder,
} from "./helpers";
import { settlePayment, validateDiscount } from "./pricing";
import { applyUsage, sameIngredients } from "../inventory/usage";

const MAX_QTY = 999;

function cleanQuantity(qty: number): number {
  if (!Number.isInteger(qty) || qty < 0 || qty > MAX_QTY) {
    throw new ConvexError({ message: `Quantity must be 0 to ${MAX_QTY}`, code: "BAD_REQUEST" });
  }
  return qty;
}

function cleanNote(note: string | undefined): string | undefined {
  const text = note?.trim();
  if (!text) return undefined;
  if (text.length > 120) {
    throw new ConvexError({ message: "Note must be 120 characters or less", code: "BAD_REQUEST" });
  }
  return text;
}

/** Full bill with its line items. Returns null for unknown ids. */
export const getOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    await requireApproved(ctx);
    const id = ctx.db.normalizeId("orders", args.orderId);
    if (!id) return null;
    const order = await ctx.db.get("orders", id);
    if (!order) return null;
    const lines = await getOrderLines(ctx, id);
    const opener = await ctx.db.get("users", order.openedBy);
    return {
      ...order,
      openedByName: opener?.name ?? opener?.username ?? "Team member",
      lines: lines.sort((a, b) => a._creationTime - b._creationTime),
    };
  },
});

export const addItem = mutation({
  args: {
    orderId: v.id("orders"),
    menuItemId: v.id("menuItems"),
    variantLabel: v.string(),
    quantity: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const order = await requireOpenOrder(ctx, args.orderId);
    const qty = cleanQuantity(args.quantity);
    if (qty < 1) throw new ConvexError({ message: "Add at least 1", code: "BAD_REQUEST" });
    const menuItem = await ctx.db.get("menuItems", args.menuItemId);
    if (!menuItem) notFound("Menu item");
    if (!menuItem.isAvailable) {
      throw new ConvexError({ message: `${menuItem.name} is not available`, code: "CONFLICT" });
    }
    const variant = menuItem.variants.find((vr) => vr.label === args.variantLabel);
    if (!variant) notFound("Size/option");
    const note = cleanNote(args.note);

    const lines = await getOrderLines(ctx, order._id);
    // Same dish, size, note, and recipe on one line keeps the bill short
    const same = lines.find(
      (l) =>
        l.menuItemId === menuItem._id &&
        l.variantLabel === variant.label &&
        l.unitPrice === variant.price &&
        l.note === note &&
        sameIngredients(l.ingredients, variant.ingredients),
    );
    if (same) {
      await ctx.db.patch("orderItems", same._id, {
        quantity: cleanQuantity(same.quantity + qty),
      });
    } else {
      if (lines.length >= MAX_LINES_PER_ORDER) {
        throw new ConvexError({ message: "This bill has too many lines", code: "BAD_REQUEST" });
      }
      await ctx.db.insert("orderItems", {
        orderId: order._id,
        menuItemId: menuItem._id,
        name: menuItem.name,
        variantLabel: variant.label,
        unitPrice: variant.price,
        quantity: qty,
        note,
        ingredients: variant.ingredients,
      });
    }
    await recalcOrder(ctx, order);
    const lowStock = await applyUsage(ctx, {
      ingredients: variant.ingredients,
      servings: qty,
      user,
      reason: usageReason(order.label, menuItem.name, variant.label),
    });
    return { lowStock };
  },
});

function usageReason(orderLabel: string, name: string, variantLabel: string) {
  return `${orderLabel}: ${name}${variantLabel ? ` (${variantLabel})` : ""}`;
}

/** Changing or removing items already on the bill is admin-only; staff can only add. */
export const setLineQuantity = mutation({
  args: { orderItemId: v.id("orderItems"), quantity: v.number() },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const line = await ctx.db.get("orderItems", args.orderItemId);
    if (!line) notFound("Order line");
    const order = await requireOpenOrder(ctx, line.orderId);
    const qty = cleanQuantity(args.quantity);
    if (qty === 0) {
      await ctx.db.delete("orderItems", line._id);
    } else {
      await ctx.db.patch("orderItems", line._id, { quantity: qty });
    }
    await recalcOrder(ctx, order);
    const servings = qty - line.quantity;
    const lowStock = await applyUsage(ctx, {
      ingredients: line.ingredients,
      servings,
      user,
      reason: `${usageReason(order.label, line.name, line.variantLabel)}${servings < 0 ? " removed" : ""}`,
    });
    return { lowStock };
  },
});

export const setDiscount = mutation({
  args: { orderId: v.id("orders"), discount: v.union(discountValidator, v.null()) },
  handler: async (ctx, args) => {
    // Staff and admins can both apply discounts at the table
    await requireApproved(ctx);
    const order = await requireOpenOrder(ctx, args.orderId);
    const discount = args.discount ? validateDiscount(args.discount) : undefined;
    await ctx.db.patch("orders", order._id, { discount });
    await recalcOrder(ctx, { ...order, discount });
    return null;
  },
});

export const setGuests = mutation({
  args: { orderId: v.id("orders"), guests: v.number() },
  handler: async (ctx, args) => {
    await requireApproved(ctx);
    const order = await requireOpenOrder(ctx, args.orderId);
    await ctx.db.patch("orders", order._id, { guests: cleanGuests(args.guests) });
    return null;
  },
});

async function releaseTable(ctx: MutationCtx, order: Doc<"orders">) {
  if (!order.tableId) return;
  const table = await ctx.db.get("diningTables", order.tableId);
  if (table?.activeOrderId === order._id) {
    await ctx.db.patch("diningTables", table._id, { activeOrderId: undefined });
  }
}

/** Bill out: records payment, stamps lines for sales reports, frees the table. */
export const payOrder = mutation({
  args: {
    orderId: v.id("orders"),
    method: paymentMethodValidator,
    tendered: v.number(),
    reference: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const order = await requireOpenOrder(ctx, args.orderId);
    const { lines, total } = await recalcOrder(ctx, order);
    if (lines.length === 0) {
      throw new ConvexError({ message: "Add items before billing out", code: "BAD_REQUEST" });
    }
    const { tendered, change } = settlePayment(total, args.method, args.tendered);
    const closedAt = new Date().toISOString();
    await ctx.db.patch("orders", order._id, {
      status: "paid",
      closedAt,
      closedBy: user._id,
      payment: { method: args.method, tendered, change, reference: cleanNote(args.reference) },
    });
    for (const line of lines) {
      await ctx.db.patch("orderItems", line._id, { closedAt });
    }
    await releaseTable(ctx, order);
    return { change };
  },
});

/** Cancels a bill. Bills with items can only be voided by an admin. */
export const voidOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const order = await requireOpenOrder(ctx, args.orderId);
    const lines = await getOrderLines(ctx, order._id);
    if (lines.length > 0 && user.role !== "admin") {
      throw new ConvexError({
        message: "Only an admin can void a bill that has items",
        code: "FORBIDDEN",
      });
    }
    await ctx.db.patch("orders", order._id, {
      status: "voided",
      closedAt: new Date().toISOString(),
      closedBy: user._id,
    });
    // Nothing was sold, so put the stock back
    for (const line of lines) {
      await applyUsage(ctx, {
        ingredients: line.ingredients,
        servings: -line.quantity,
        user,
        reason: `${usageReason(order.label, line.name, line.variantLabel)} voided`,
      });
    }
    await releaseTable(ctx, order);
    return null;
  },
});
