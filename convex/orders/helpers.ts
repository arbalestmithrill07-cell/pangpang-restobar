import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel.d.ts";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { computeDiscount } from "./pricing";

// Generous cap on line items per bill keeps every read bounded
export const MAX_LINES_PER_ORDER = 300;

export function notFound(what: string): never {
  throw new ConvexError({ message: `${what} not found`, code: "NOT_FOUND" });
}

export async function getOrderLines(ctx: QueryCtx | MutationCtx, orderId: Id<"orders">) {
  return await ctx.db
    .query("orderItems")
    .withIndex("by_orderId", (q) => q.eq("orderId", orderId))
    .take(MAX_LINES_PER_ORDER);
}

export async function requireOpenOrder(ctx: MutationCtx, orderId: Id<"orders">) {
  const order = await ctx.db.get("orders", orderId);
  if (!order) notFound("Order");
  if (order.status !== "open") {
    throw new ConvexError({ message: "This bill is already closed", code: "CONFLICT" });
  }
  return order;
}

/** Recomputes the denormalized totals so the table board stays a cheap read. */
export async function recalcOrder(ctx: MutationCtx, order: Doc<"orders">) {
  const lines = await getOrderLines(ctx, order._id);
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
  const discountAmount = computeDiscount(subtotal, order.discount);
  await ctx.db.patch("orders", order._id, {
    subtotal,
    itemCount,
    discountAmount,
    total: subtotal - discountAmount,
  });
  return { lines, subtotal, total: subtotal - discountAmount };
}

export function newOrderFields(args: {
  kind: "dine_in" | "event";
  label: string;
  guests: number;
  openedBy: Id<"users">;
  tableId?: Id<"diningTables">;
  eventId?: Id<"events">;
}) {
  return {
    ...args,
    status: "open" as const,
    openedAt: new Date().toISOString(),
    subtotal: 0,
    itemCount: 0,
    discountAmount: 0,
    total: 0,
  };
}

export function cleanGuests(guests: number): number {
  if (!Number.isInteger(guests) || guests < 1 || guests > 500) {
    throw new ConvexError({ message: "Guests must be between 1 and 500", code: "BAD_REQUEST" });
  }
  return guests;
}
