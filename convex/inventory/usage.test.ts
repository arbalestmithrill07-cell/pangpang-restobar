import { newTest, signUp } from "../test.helpers";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";
import { modules } from "../test.setup";

const admin = { name: "Admin" };

async function setup() {
  const t = newTest();
  const asAdmin = await signUp(t, admin);
  await asAdmin.mutation(api.users.updateCurrentUser, {});
  const beerId = await asAdmin.mutation(api.inventory.items.create, {
    name: "Beer",
    unit: "bottle",
    lowStockAt: 12,
    quantity: 20,
  });
  const categoryId = await asAdmin.mutation(api.menu.items.createCategory, { name: "Drinks" });
  const menuItemId = await asAdmin.mutation(api.menu.items.createItem, {
    categoryId,
    name: "San Mig Light",
    variants: [
      { label: "Bottle", price: 9_000, ingredients: [{ inventoryItemId: beerId, quantity: 1 }] },
      { label: "Bucket", price: 50_000, ingredients: [{ inventoryItemId: beerId, quantity: 6 }] },
    ],
  });
  const tableId = await asAdmin.mutation(api.orders.tables.createTable, { name: "Table 1" });
  const orderId = await asAdmin.mutation(api.orders.tables.openTable, { tableId, guests: 2 });
  const stock = async () => (await t.run((ctx) => ctx.db.get("inventoryItems", beerId)))?.quantity;
  return { t, asAdmin, beerId, menuItemId, orderId, stock };
}

describe("automatic stock deduction", () => {
  it("unlinks a deleted stock item from menu sizes", async () => {
    const { t, asAdmin, beerId, menuItemId } = await setup();
    await asAdmin.mutation(api.inventory.items.remove, { itemId: beerId });
    const item = await t.run((ctx) => ctx.db.get("menuItems", menuItemId));
    expect(item!.variants.every((vr) => vr.ingredients === undefined)).toBe(true);
  });
  it("takes 6 beers per bucket and adjusts when the quantity changes", async () => {
    const { t, asAdmin, menuItemId, orderId, stock } = await setup();
    await asAdmin.mutation(api.orders.orders.addItem, { orderId, menuItemId, variantLabel: "Bucket", quantity: 1 });
    expect(await stock()).toBe(14);
    await asAdmin.mutation(api.orders.orders.addItem, { orderId, menuItemId, variantLabel: "Bottle", quantity: 2 });
    expect(await stock()).toBe(12);

    const bucketLine = (await t.run((ctx) => ctx.db.query("orderItems").collect())).find(
      (l) => l.variantLabel === "Bucket",
    );
    await asAdmin.mutation(api.orders.orders.setLineQuantity, { orderItemId: bucketLine!._id, quantity: 2 });
    expect(await stock()).toBe(6);
    await asAdmin.mutation(api.orders.orders.setLineQuantity, { orderItemId: bucketLine!._id, quantity: 0 });
    expect(await stock()).toBe(18);

    const movements = await t.run((ctx) => ctx.db.query("stockMovements").collect());
    expect(movements.filter((m) => m.kind === "sale")).toHaveLength(4);
  });

  it("allows the sale when stock runs out, warns, and returns stock on void", async () => {
    const { asAdmin, menuItemId, orderId, stock } = await setup();
    const res = await asAdmin.mutation(api.orders.orders.addItem, {
      orderId,
      menuItemId,
      variantLabel: "Bucket",
      quantity: 4,
    });
    expect(await stock()).toBe(-4);
    expect(res.lowStock).toEqual(["Beer"]);

    await asAdmin.mutation(api.orders.orders.voidOrder, { orderId });
    expect(await stock()).toBe(20);
  });

  it("uses the recipe saved on the bill even if the menu changes later", async () => {
    const { t, asAdmin, menuItemId, orderId, stock, beerId } = await setup();
    await asAdmin.mutation(api.orders.orders.addItem, { orderId, menuItemId, variantLabel: "Bucket", quantity: 1 });
    const item = await t.run((ctx) => ctx.db.get("menuItems", menuItemId));
    await asAdmin.mutation(api.menu.items.updateItem, {
      itemId: menuItemId,
      categoryId: item!.categoryId,
      name: item!.name,
      variants: [{ label: "Bucket", price: 50_000, ingredients: [{ inventoryItemId: beerId, quantity: 5 }] }],
    });
    await asAdmin.mutation(api.orders.orders.voidOrder, { orderId });
    expect(await stock()).toBe(20);
  });

  it("registers unlinked sizes in inventory automatically without duplicates", async () => {
    const { t, asAdmin, beerId } = await setup();
    const categoryId = await asAdmin.mutation(api.menu.items.createCategory, { name: "Food" });
    const autoStock = { unit: "servings", lowStockAt: 5 };
    const sisigId = await asAdmin.mutation(api.menu.items.createItem, {
      categoryId,
      name: "Sisig",
      autoStock,
      variants: [
        { label: "Small", price: 20_000 },
        { label: "Large", price: 35_000, ingredients: [{ inventoryItemId: beerId, quantity: 1 }] },
      ],
    });
    const stock = await t.run((ctx) => ctx.db.query("inventoryItems").collect());
    const small = stock.find((s) => s.name === "Sisig (Small)");
    expect(small).toMatchObject({ unit: "servings", quantity: 0, lowStockAt: 5 });
    expect(stock.some((s) => s.name === "Sisig (Large)")).toBe(false);

    const sisig = await t.run((ctx) => ctx.db.get("menuItems", sisigId));
    expect(sisig!.variants[0].ingredients).toEqual([{ inventoryItemId: small!._id, quantity: 1 }]);

    // Re-saving with the size unlinked reuses the same stock item
    await asAdmin.mutation(api.menu.items.updateItem, {
      itemId: sisigId,
      categoryId,
      name: "Sisig",
      autoStock,
      variants: [{ label: "Small", price: 20_000 }, sisig!.variants[1]],
    });
    const after = await t.run((ctx) => ctx.db.query("inventoryItems").collect());
    expect(after.filter((s) => s.name === "Sisig (Small)")).toHaveLength(1);

    // Without the option nothing is created
    await asAdmin.mutation(api.menu.items.createItem, { categoryId, name: "Rice", variants: [{ label: "", price: 2_500 }] });
    const final = await t.run((ctx) => ctx.db.query("inventoryItems").collect());
    expect(final.some((s) => s.name === "Rice")).toBe(false);
  });

  it("rejects bad recipes", async () => {
    const { asAdmin, beerId } = await setup();
    const categoryId = await asAdmin.mutation(api.menu.items.createCategory, { name: "Bad" });
    await expect(
      asAdmin.mutation(api.menu.items.createItem, {
        categoryId,
        name: "Bad",
        variants: [{ label: "", price: 100, ingredients: [{ inventoryItemId: beerId, quantity: 0 }] }],
      }),
    ).rejects.toThrow();
    await expect(
      asAdmin.mutation(api.menu.items.createItem, {
        categoryId,
        name: "Dup",
        variants: [
          {
            label: "",
            price: 100,
            ingredients: [
              { inventoryItemId: beerId, quantity: 1 },
              { inventoryItemId: beerId, quantity: 2 },
            ],
          },
        ],
      }),
    ).rejects.toThrow();
  });
});
