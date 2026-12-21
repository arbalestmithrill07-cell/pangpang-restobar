import { newTest, signUp } from "../test.helpers";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";
import { modules } from "../test.setup";

const admin = { name: "Admin" };
const staff = { name: "Staff" };

async function setup() {
  const t = newTest();
  const asAdmin = await signUp(t, admin);
  const asStaff = await signUp(t, staff);
  await asAdmin.mutation(api.users.updateCurrentUser, {});
  const staffId = await asStaff.mutation(api.users.updateCurrentUser, {});
  await asAdmin.mutation(api.users.setStatus, { userId: staffId, status: "approved" });
  const categoryId = await asAdmin.mutation(api.menu.items.createCategory, { name: "Chicken" });
  const chickenId = await asAdmin.mutation(api.menu.items.createItem, {
    categoryId,
    name: "Fried Chicken",
    variants: [
      { label: "Half", price: 39_000 },
      { label: "Whole", price: 78_000 },
    ],
  });
  const tableId = await asAdmin.mutation(api.orders.tables.createTable, { name: "Table 1" });
  return { t, asAdmin, asStaff, chickenId, tableId };
}

describe("dine-in orders", () => {
  it("keeps a running total, applies discounts, and frees the table on payment", async () => {
    const { t, asAdmin, asStaff, chickenId, tableId } = await setup();
    const orderId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 2 });
    await expect(asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 2 })).rejects.toThrow();

    const add = (variantLabel: string, quantity: number) =>
      asStaff.mutation(api.orders.orders.addItem, { orderId, menuItemId: chickenId, variantLabel, quantity });
    await add("Half", 1);
    await add("Half", 1);
    await add("Whole", 1);

    let order = await asStaff.query(api.orders.orders.getOrder, { orderId });
    expect(order?.lines).toHaveLength(2);
    expect(order?.total).toBe(156_000);

    await asAdmin.mutation(api.orders.orders.setDiscount, {
      orderId,
      discount: { type: "senior_pwd", qualified: 1, guests: 2 },
    });
    order = await asStaff.query(api.orders.orders.getOrder, { orderId });
    expect(order?.discountAmount).toBe(15_600);
    expect(order?.total).toBe(140_400);

    await expect(
      asStaff.mutation(api.orders.orders.payOrder, { orderId, method: "cash", tendered: 100_000 }),
    ).rejects.toThrow();
    const { change } = await asStaff.mutation(api.orders.orders.payOrder, {
      orderId,
      method: "cash",
      tendered: 150_000,
    });
    expect(change).toBe(9_600);

    const board = await asStaff.query(api.orders.tables.listBoard, {});
    expect(board[0].order).toBeNull();
    const lines = await t.run((ctx) => ctx.db.query("orderItems").collect());
    expect(lines.every((l) => typeof l.closedAt === "string")).toBe(true);
    await expect(add("Half", 1)).rejects.toThrow();

    // Admins see the bill-out in the log with who billed it out; staff cannot open the log
    const log = await asAdmin.query(api.orders.billOuts.list, { paginationOpts: { numItems: 10, cursor: null } });
    expect(log.page).toHaveLength(1);
    expect(log.page[0]).toMatchObject({ total: 140_400, method: "cash", closedByName: "Staff" });
    await expect(
      asStaff.query(api.orders.billOuts.list, { paginationOpts: { numItems: 10, cursor: null } }),
    ).rejects.toThrow();
  });

  it("only lets admins void a bill that has items", async () => {
    const { asAdmin, asStaff, chickenId, tableId } = await setup();
    const orderId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 2 });
    await asStaff.mutation(api.orders.orders.addItem, {
      orderId,
      menuItemId: chickenId,
      variantLabel: "Half",
      quantity: 1,
    });
    await expect(asStaff.mutation(api.orders.orders.voidOrder, { orderId })).rejects.toThrow();
    await asAdmin.mutation(api.orders.orders.voidOrder, { orderId });
    const board = await asStaff.query(api.orders.tables.listBoard, {});
    expect(board[0].order).toBeNull();
  });

  it("lets staff add items and discounts but only admins change line items", async () => {
    const { asAdmin, asStaff, chickenId, tableId } = await setup();
    const orderId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 2 });
    await asStaff.mutation(api.orders.orders.addItem, { orderId, menuItemId: chickenId, variantLabel: "Half", quantity: 2 });
    const order = await asStaff.query(api.orders.orders.getOrder, { orderId });
    const orderItemId = order!.lines[0]._id;

    await expect(asStaff.mutation(api.orders.orders.setLineQuantity, { orderItemId, quantity: 1 })).rejects.toThrow();

    await asAdmin.mutation(api.orders.orders.setLineQuantity, { orderItemId, quantity: 1 });
    await asStaff.mutation(api.orders.orders.setDiscount, { orderId, discount: { type: "percent", percent: 10 } });
    const after = await asAdmin.query(api.orders.orders.getOrder, { orderId });
    expect(after?.subtotal).toBe(39_000);
    expect(after?.discountAmount).toBe(3_900);
  });

  it("renaming a table updates its open bill but not paid ones", async () => {
    const { asAdmin, asStaff, chickenId, tableId } = await setup();
    const paidId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 1 });
    await asStaff.mutation(api.orders.orders.addItem, { orderId: paidId, menuItemId: chickenId, variantLabel: "Half", quantity: 1 });
    await asStaff.mutation(api.orders.orders.payOrder, { orderId: paidId, method: "cash", tendered: 39_000 });

    const openId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 2 });
    await expect(asStaff.mutation(api.orders.tables.renameTable, { tableId, name: "Kubo 1" })).rejects.toThrow();
    await asAdmin.mutation(api.orders.tables.renameTable, { tableId, name: "Kubo 1" });

    expect((await asStaff.query(api.orders.orders.getOrder, { orderId: openId }))?.label).toBe("Kubo 1");
    expect((await asStaff.query(api.orders.orders.getOrder, { orderId: paidId }))?.label).toBe("Table 1");
  });

  it("rejects unavailable items and unknown sizes", async () => {
    const { asAdmin, asStaff, chickenId, tableId } = await setup();
    const orderId = await asStaff.mutation(api.orders.tables.openTable, { tableId, guests: 1 });
    await expect(
      asStaff.mutation(api.orders.orders.addItem, { orderId, menuItemId: chickenId, variantLabel: "Jumbo", quantity: 1 }),
    ).rejects.toThrow();
    await asAdmin.mutation(api.menu.items.setAvailability, { itemId: chickenId, isAvailable: false });
    await expect(
      asStaff.mutation(api.orders.orders.addItem, { orderId, menuItemId: chickenId, variantLabel: "Half", quantity: 1 }),
    ).rejects.toThrow();
  });
});
