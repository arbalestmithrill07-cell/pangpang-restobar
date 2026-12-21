import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const roleValidator = v.union(v.literal("admin"), v.literal("staff"));
export const statusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("rejected"),
);

/** Stock used by ONE serving, e.g. 6 bottles of beer for a bucket. */
export const ingredientValidator = v.object({
  inventoryItemId: v.id("inventoryItems"),
  quantity: v.number(),
});

/** One size/option of a menu item, e.g. "Half" at 39000 centavos. */
export const variantValidator = v.object({
  label: v.string(),
  // Price in centavos (PHP smallest unit)
  price: v.number(),
  // Stock deducted automatically when this size is added to a bill
  ingredients: v.optional(v.array(ingredientValidator)),
});

export const discountValidator = v.union(
  // Senior citizen / PWD: 20% off the qualified guests' share of the bill
  v.object({ type: v.literal("senior_pwd"), qualified: v.number(), guests: v.number() }),
  v.object({ type: v.literal("percent"), percent: v.number(), reason: v.optional(v.string()) }),
  // Fixed amount in centavos
  v.object({ type: v.literal("fixed"), amount: v.number(), reason: v.optional(v.string()) }),
);

export const paymentMethodValidator = v.union(
  v.literal("cash"),
  v.literal("gcash"),
  v.literal("card"),
);

export const orderStatusValidator = v.union(
  v.literal("open"),
  v.literal("paid"),
  v.literal("voided"),
);

export const eventStatusValidator = v.union(
  v.literal("upcoming"),
  v.literal("ongoing"),
  v.literal("completed"),
  v.literal("cancelled"),
);

export const eventRoomValidator = v.union(v.literal("vip_room_1"), v.literal("vip_room_2"));

/** Package = pax × price per pax. Order = billed from menu items on one event bill. */
export const eventBillingValidator = v.union(v.literal("package"), v.literal("order"));

/** Movements staff can record by hand on the Inventory page. */
export const manualStockKindValidator = v.union(
  v.literal("in"),
  v.literal("out"),
  v.literal("adjust"),
  // Spoiled/wasted stock; also recorded as a spoilage expense
  v.literal("spoil"),
);

export const stockMovementKindValidator = v.union(
  manualStockKindValidator,
  // Automatic: used by an order (negative) or returned from a bill (positive)
  v.literal("sale"),
);

export const expenseCategoryValidator = v.union(
  v.literal("spoilage"),
  v.literal("supplies"),
  v.literal("utilities"),
  v.literal("salaries"),
  v.literal("rent"),
  v.literal("maintenance"),
  v.literal("other"),
);

export const clearKindValidator = v.union(v.literal("sales"), v.literal("expenses"));

export const clearStateValidator = v.union(
  // Records are being hidden in the background
  v.literal("clearing"),
  // Hidden from reports; can be restored or deleted forever
  v.literal("archived"),
  v.literal("restoring"),
  v.literal("deleting"),
);

export default defineSchema({
  // One "Clear data" action: a group of sales or expenses hidden from reports together
  clearBatches: defineTable({
    kind: clearKindValidator,
    state: clearStateValidator,
    // Range cleared (ISO, UTC). No start = everything up to `end`
    start: v.optional(v.string()),
    end: v.string(),
    count: v.number(),
    // Centavos
    total: v.number(),
    clearedAt: v.string(),
    clearedBy: v.id("users"),
    clearedByName: v.string(),
  }).index("by_kind_and_clearedAt", ["kind", "clearedAt"]),

  // Accounts are created by Convex Auth (username + password sign-in)
  users: defineTable({
    name: v.optional(v.string()),
    // Sign-in username, copied from the auth component for display
    username: v.optional(v.string()),
    email: v.optional(v.string()),
    // Optional so pre-existing rows stay valid; missing = pending staff
    role: v.optional(roleValidator),
    status: v.optional(statusValidator),
  })
    .index("by_status", ["status"]),

  menuCategories: defineTable({
    name: v.string(),
    sortOrder: v.number(),
  }).index("by_sortOrder", ["sortOrder"]),

  menuItems: defineTable({
    categoryId: v.id("menuCategories"),
    name: v.string(),
    description: v.optional(v.string()),
    // Small bounded list (max 10) of sizes/options with prices
    variants: v.array(variantValidator),
    isAvailable: v.boolean(),
    sortOrder: v.number(),
  }).index("by_categoryId_and_sortOrder", ["categoryId", "sortOrder"]),

  diningTables: defineTable({
    name: v.string(),
    sortOrder: v.number(),
    // Set while guests are seated; cleared when the bill is paid or voided
    activeOrderId: v.optional(v.id("orders")),
  }).index("by_sortOrder", ["sortOrder"]),

  orders: defineTable({
    kind: v.union(v.literal("dine_in"), v.literal("event")),
    tableId: v.optional(v.id("diningTables")),
    eventId: v.optional(v.id("events")),
    label: v.string(),
    guests: v.number(),
    status: orderStatusValidator,
    openedAt: v.string(),
    openedBy: v.id("users"),
    // Denormalized totals (centavos), recalculated on every item change
    subtotal: v.number(),
    itemCount: v.number(),
    discount: v.optional(discountValidator),
    discountAmount: v.number(),
    total: v.number(),
    closedAt: v.optional(v.string()),
    closedBy: v.optional(v.id("users")),
    payment: v.optional(
      v.object({
        method: paymentMethodValidator,
        tendered: v.number(),
        change: v.number(),
        reference: v.optional(v.string()),
      }),
    ),
    // Set when an admin clears this sale from reports (restorable)
    clearBatchId: v.optional(v.id("clearBatches")),
  })
    .index("by_status_and_clearBatchId_and_closedAt", ["status", "clearBatchId", "closedAt"])
    .index("by_eventId_and_status", ["eventId", "status"]),

  orderItems: defineTable({
    orderId: v.id("orders"),
    menuItemId: v.id("menuItems"),
    // Snapshots so later menu edits don't change past bills
    name: v.string(),
    variantLabel: v.string(),
    unitPrice: v.number(),
    quantity: v.number(),
    note: v.optional(v.string()),
    // Recipe snapshot (per serving) so later menu edits return the right stock
    ingredients: v.optional(v.array(ingredientValidator)),
    // Copied from the order when it is paid, for sales reports
    closedAt: v.optional(v.string()),
    clearBatchId: v.optional(v.id("clearBatches")),
  })
    .index("by_orderId", ["orderId"])
    .index("by_clearBatchId_and_closedAt", ["clearBatchId", "closedAt"]),

  events: defineTable({
    name: v.string(),
    clientName: v.string(),
    // Calendar day, YYYY-MM-DD
    eventDate: v.string(),
    pax: v.number(),
    packageName: v.string(),
    pricePerPax: v.number(),
    // Centavos already paid by the client; deducted from the package total
    downpayment: v.optional(v.number()),
    status: eventStatusValidator,
    notes: v.optional(v.string()),
    // Missing = no VIP room (main area)
    room: v.optional(eventRoomValidator),
    // Missing = package (events created before billing types existed)
    billing: v.optional(eventBillingValidator),
    // The event's own bill for "order" billing; opened on first click
    mainOrderId: v.optional(v.id("orders")),
  }).index("by_eventDate", ["eventDate"]),

  inventoryItems: defineTable({
    name: v.string(),
    unit: v.string(),
    quantity: v.number(),
    lowStockAt: v.number(),
    // Cost per unit in centavos, used to value spoilage
    unitCost: v.optional(v.number()),
  }).index("by_name", ["name"]),

  stockMovements: defineTable({
    inventoryItemId: v.id("inventoryItems"),
    kind: stockMovementKindValidator,
    change: v.number(),
    balanceAfter: v.number(),
    reason: v.optional(v.string()),
    userId: v.id("users"),
    userName: v.string(),
    at: v.string(),
    // Value lost in centavos (spoilage only)
    cost: v.optional(v.number()),
  }).index("by_inventoryItemId", ["inventoryItemId"]),

  expenses: defineTable({
    category: expenseCategoryValidator,
    description: v.string(),
    // Centavos
    amount: v.number(),
    spentAt: v.string(),
    // Snapshot for spoilage entries (kept even if the item is later deleted)
    spoilage: v.optional(
      v.object({
        itemName: v.string(),
        quantity: v.number(),
        unit: v.string(),
        unitCost: v.number(),
      }),
    ),
    recordedBy: v.id("users"),
    recordedByName: v.string(),
    clearBatchId: v.optional(v.id("clearBatches")),
  })
    .index("by_clearBatchId_and_spentAt", ["clearBatchId", "spentAt"])
    .index("by_category_and_clearBatchId_and_spentAt", ["category", "clearBatchId", "spentAt"]),
});
