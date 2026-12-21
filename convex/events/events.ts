import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { requireAdmin, requireApproved } from "../lib/auth";
import { cleanDescription, cleanName } from "../menu/validation";
import { eventBillingValidator, eventRoomValidator, eventStatusValidator } from "../schema";
import { cleanGuests, newOrderFields, notFound } from "../orders/helpers";
import { withBilling } from "./billing";

const MAX_EVENTS = 200;
// Bounded per-event read; an event area rarely has more bills than this
const MAX_EVENT_ORDERS = 1000;

function bad(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

const eventFields = {
  name: v.string(),
  clientName: v.string(),
  eventDate: v.string(),
  pax: v.number(),
  packageName: v.string(),
  pricePerPax: v.number(),
  downpayment: v.optional(v.number()),
  notes: v.optional(v.string()),
  room: v.optional(eventRoomValidator),
  billing: v.optional(eventBillingValidator),
};

const ORDER_BILLING_LABEL = "By order";

function cleanEvent(args: {
  name: string;
  clientName: string;
  eventDate: string;
  pax: number;
  packageName: string;
  pricePerPax: number;
  downpayment?: number;
  notes?: string;
  room?: "vip_room_1" | "vip_room_2";
  billing?: "package" | "order";
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.eventDate)) bad("Pick a valid event date");
  if (!Number.isInteger(args.pax) || args.pax < 1 || args.pax > 5000) bad("Pax must be 1 to 5000");
  const billing = args.billing ?? "package";
  const base = {
    name: cleanName(args.name, "Event name", 80),
    clientName: cleanName(args.clientName, "Client name", 80),
    eventDate: args.eventDate,
    pax: args.pax,
    notes: cleanDescription(args.notes),
    room: args.room,
    billing,
  };
  // By-order events are charged from menu items on the event bill, so no package price
  if (billing === "order") {
    return { ...base, packageName: ORDER_BILLING_LABEL, pricePerPax: 0, downpayment: 0 };
  }
  if (!Number.isInteger(args.pricePerPax) || args.pricePerPax < 0 || args.pricePerPax > 10_000_000) {
    bad("Enter a valid price per pax");
  }
  const downpayment = args.downpayment ?? 0;
  if (!Number.isInteger(downpayment) || downpayment < 0) bad("Enter a valid downpayment");
  if (downpayment > args.pax * args.pricePerPax) bad("Downpayment can't be more than the package total");
  return {
    ...base,
    packageName: cleanName(args.packageName, "Package", 80),
    pricePerPax: args.pricePerPax,
    downpayment,
  };
}

async function eventSales(ctx: QueryCtx, eventId: Id<"events">) {
  const [paid, open] = await Promise.all(
    (["paid", "open"] as const).map((status) =>
      ctx.db
        .query("orders")
        .withIndex("by_eventId_and_status", (q) => q.eq("eventId", eventId).eq("status", status))
        .take(MAX_EVENT_ORDERS),
    ),
  );
  return { paid, open };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireApproved(ctx);
    const events = await ctx.db.query("events").withIndex("by_eventDate").order("desc").take(MAX_EVENTS);
    return events.map(withBilling);
  },
});

/** Live monitor for one event: package value, area sales, and open tabs. */
export const getMonitor = query({
  args: { eventId: v.string() },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const isAdmin = user.role === "admin";
    const id = ctx.db.normalizeId("events", args.eventId);
    if (!id) return null;
    const event = await ctx.db.get("events", id);
    if (!event) return null;
    const { paid, open } = await eventSales(ctx, id);
    const sum = (list: typeof paid) => list.reduce((s, o) => s + o.total, 0);
    const billed = withBilling(event);
    const mainOrder = billed.billing === "order" && event.mainOrderId ? await ctx.db.get("orders", event.mainOrderId) : null;
    // A voided event bill is replaced on next open, so treat it as none
    const mainBill = mainOrder && mainOrder.status !== "voided"
      ? { _id: mainOrder._id, status: mainOrder.status, total: mainOrder.total, itemCount: mainOrder.itemCount }
      : null;
    return {
      event: billed,
      mainBill,
      paidSales: sum(paid),
      paidCount: paid.length,
      openSales: sum(open),
      discounts: paid.reduce((s, o) => s + o.discountAmount, 0),
      // The event bill has its own card, so it's left out of the extra tabs
      openTabs: open
        .filter((o) => o._id !== mainBill?._id)
        .map((o) => ({ _id: o._id, label: o.label, guests: o.guests, total: o.total, itemCount: o.itemCount, openedAt: o.openedAt }))
        .sort((a, b) => a.openedAt.localeCompare(b.openedAt)),
      // The bill-out log is admin-only; staff get null
      recentPaid: isAdmin
        ? paid
            .map((o) => ({ _id: o._id, label: o.label, total: o.total, closedAt: o.closedAt ?? o.openedAt, method: o.payment?.method }))
            .sort((a, b) => b.closedAt.localeCompare(a.closedAt))
            .slice(0, 30)
        : null,
    };
  },
});

export const create = mutation({
  args: eventFields,
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db.insert("events", { ...cleanEvent(args), status: "upcoming" });
  },
});

export const update = mutation({
  args: { eventId: v.id("events"), ...eventFields },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const { eventId, ...rest } = args;
    if (!(await ctx.db.get("events", eventId))) notFound("Event");
    await ctx.db.patch("events", eventId, cleanEvent(rest));
    return null;
  },
});

export const setStatus = mutation({
  args: { eventId: v.id("events"), status: eventStatusValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get("events", args.eventId))) notFound("Event");
    if (args.status === "completed" || args.status === "cancelled") {
      const openTab = await ctx.db
        .query("orders")
        .withIndex("by_eventId_and_status", (q) => q.eq("eventId", args.eventId).eq("status", "open"))
        .first();
      if (openTab) bad("Close all open event tabs first");
    }
    await ctx.db.patch("events", args.eventId, { status: args.status });
    return null;
  },
});

export const remove = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get("events", args.eventId))) notFound("Event");
    const anyOrder = await ctx.db
      .query("orders")
      .withIndex("by_eventId_and_status", (q) => q.eq("eventId", args.eventId))
      .first();
    if (anyOrder) {
      throw new ConvexError({
        message: "This event has sales. Cancel it instead of deleting.",
        code: "CONFLICT",
      });
    }
    await ctx.db.delete("events", args.eventId);
    return null;
  },
});

async function requireOpenEvent(ctx: MutationCtx, eventId: Id<"events">) {
  const event = await ctx.db.get("events", eventId);
  if (!event) notFound("Event");
  if (event.status === "completed" || event.status === "cancelled") {
    bad("This event is closed");
  }
  if (event.status === "upcoming") {
    await ctx.db.patch("events", event._id, { status: "ongoing" });
  }
  return event;
}

/** Returns the by-order event's own bill, opening it the first time. */
export const openMainBill = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, args): Promise<Id<"orders">> => {
    const user = await requireApproved(ctx);
    const existing = await ctx.db.get("events", args.eventId);
    if (!existing) notFound("Event");
    if ((existing.billing ?? "package") !== "order") bad("This event is billed by package");
    if (existing.mainOrderId) {
      const order = await ctx.db.get("orders", existing.mainOrderId);
      // Paid bills stay viewable; only a voided bill gets replaced
      if (order && order.status !== "voided") return order._id;
    }
    const event = await requireOpenEvent(ctx, args.eventId);
    const orderId = await ctx.db.insert(
      "orders",
      newOrderFields({
        kind: "event",
        eventId: event._id,
        label: `${event.name} bill`.slice(0, 40),
        guests: Math.min(event.pax, 500),
        openedBy: user._id,
      }),
    );
    await ctx.db.patch("events", event._id, { mainOrderId: orderId });
    return orderId;
  },
});

/** Starts a bill in the event area (e.g. bar or add-on orders). */
export const openTab = mutation({
  args: { eventId: v.id("events"), label: v.string(), guests: v.number() },
  handler: async (ctx, args) => {
    const user = await requireApproved(ctx);
    const event = await requireOpenEvent(ctx, args.eventId);
    return await ctx.db.insert(
      "orders",
      newOrderFields({
        kind: "event",
        eventId: event._id,
        label: cleanName(args.label, "Tab name", 40),
        guests: cleanGuests(args.guests),
        openedBy: user._id,
      }),
    );
  },
});
