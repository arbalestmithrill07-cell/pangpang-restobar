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
  const itemId = await asAdmin.mutation(api.inventory.items.create, {
    name: "Pork belly",
    unit: "kg",
    lowStockAt: 5,
    quantity: 10,
  });
  return { asAdmin, asStaff, itemId };
}

describe("inventory", () => {
  it("lets only admins create items", async () => {
    const { asStaff } = await setup();
    await expect(
      asStaff.mutation(api.inventory.items.create, { name: "Rice", unit: "kg", lowStockAt: 1 }),
    ).rejects.toThrow();
  });

  it("blocks staff from viewing or changing stock", async () => {
    const { asStaff, itemId } = await setup();
    await expect(asStaff.query(api.inventory.items.list, {})).rejects.toThrow();
    await expect(asStaff.query(api.inventory.items.lowStockCount, {})).rejects.toThrow();
    await expect(
      asStaff.query(api.inventory.items.history, { itemId, paginationOpts: { numItems: 10, cursor: null } }),
    ).rejects.toThrow();
    await expect(
      asStaff.mutation(api.inventory.items.adjustStock, { itemId, kind: "in", amount: 1 }),
    ).rejects.toThrow();
    await expect(
      asStaff.query(api.expenses.expenses.spoilageSummary, {
        start: "2026-11-01T00:00:00.000Z",
        end: "2026-11-02T00:00:00.000Z",
      }),
    ).rejects.toThrow();
  });

  it("rejects duplicate names ignoring case", async () => {
    const { asAdmin } = await setup();
    await expect(
      asAdmin.mutation(api.inventory.items.create, { name: "pork BELLY", unit: "kg", lowStockAt: 1 }),
    ).rejects.toThrow();
  });

  it("rejects stock out below zero", async () => {
    const { asAdmin, itemId } = await setup();
    await expect(
      asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "out", amount: 10.5 }),
    ).rejects.toThrow("Not enough stock");
    const items = await asAdmin.query(api.inventory.items.list, {});
    expect(items[0].quantity).toBe(10);
  });

  it("rejects invalid amounts", async () => {
    const { asAdmin, itemId } = await setup();
    await expect(
      asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "in", amount: 0 }),
    ).rejects.toThrow();
    await expect(
      asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "adjust", amount: -1 }),
    ).rejects.toThrow();
    await expect(
      asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "in", amount: Infinity }),
    ).rejects.toThrow();
  });

  it("records in, out and adjust with correct balances", async () => {
    const { asAdmin, itemId } = await setup();
    await asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "in", amount: 2.5 });
    await asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "out", amount: 4, reason: "Lunch" });
    await asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "adjust", amount: 3 });

    const items = await asAdmin.query(api.inventory.items.list, {});
    expect(items[0].quantity).toBe(3);

    const page = await asAdmin.query(api.inventory.items.history, {
      itemId,
      paginationOpts: { numItems: 10, cursor: null },
    });
    // Newest first; the oldest entry is the starting stock
    expect(page.page.map((m) => [m.kind, m.change, m.balanceAfter])).toEqual([
      ["adjust", -5.5, 3],
      ["out", -4, 8.5],
      ["in", 2.5, 12.5],
      ["in", 10, 10],
    ]);
    expect(page.page[1].reason).toBe("Lunch");
    expect(page.page[0].userName).toBe("Admin");
  });

  it("counts low-stock items", async () => {
    const { asAdmin, itemId } = await setup();
    expect(await asAdmin.query(api.inventory.items.lowStockCount, {})).toBe(0);
    await asAdmin.mutation(api.inventory.items.adjustStock, { itemId, kind: "out", amount: 5 });
    expect(await asAdmin.query(api.inventory.items.lowStockCount, {})).toBe(1);
  });

  it("removes an item and its movements", async () => {
    const { asAdmin, itemId } = await setup();
    await asAdmin.mutation(api.inventory.items.remove, { itemId });
    expect(await asAdmin.query(api.inventory.items.list, {})).toHaveLength(0);
  });
});
