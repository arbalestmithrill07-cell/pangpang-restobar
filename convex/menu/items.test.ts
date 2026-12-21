import { newTest, signUp } from "../test.helpers";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../_generated/api";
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
  return { t, asAdmin, asStaff, categoryId };
}

describe("menu", () => {
  it("lets only admins change the menu", async () => {
    const { asStaff, categoryId } = await setup();
    await expect(
      asStaff.mutation(api.menu.items.createItem, {
        categoryId,
        name: "Fried Chicken",
        variants: [{ label: "", price: 39000 }],
      }),
    ).rejects.toThrow();
  });

  it("rejects invalid prices and unlabeled or duplicate sizes", async () => {
    const { asAdmin, categoryId } = await setup();
    const make = (variants: { label: string; price: number }[]) =>
      asAdmin.mutation(api.menu.items.createItem, { categoryId, name: "Wings", variants });
    await expect(make([])).rejects.toThrow();
    await expect(make([{ label: "", price: -100 }])).rejects.toThrow();
    await expect(make([{ label: "", price: 10.5 }])).rejects.toThrow();
    await expect(make([{ label: "Half", price: 100 }, { label: "", price: 200 }])).rejects.toThrow();
    await expect(make([{ label: "Half", price: 100 }, { label: "half", price: 200 }])).rejects.toThrow();
    await expect(make([{ label: "Half", price: 39000 }, { label: "Whole", price: 78000 }])).resolves.toBeTruthy();
  });

  it("hides unavailable items from staff but not admins", async () => {
    const { asAdmin, asStaff, categoryId } = await setup();
    const itemId = await asAdmin.mutation(api.menu.items.createItem, {
      categoryId,
      name: "Kebab",
      variants: [{ label: "", price: 33000 }],
    });
    await asAdmin.mutation(api.menu.items.setAvailability, { itemId, isAvailable: false });
    const staffMenu = await asStaff.query(api.menu.items.getMenu, {});
    const adminMenu = await asAdmin.query(api.menu.items.getMenu, {});
    expect(staffMenu[0].items).toHaveLength(0);
    expect(adminMenu[0].items).toHaveLength(1);
  });

  it("blocks deleting a category that still has items", async () => {
    const { asAdmin, categoryId } = await setup();
    await asAdmin.mutation(api.menu.items.createItem, {
      categoryId,
      name: "Kebab",
      variants: [{ label: "", price: 33000 }],
    });
    await expect(asAdmin.mutation(api.menu.items.deleteCategory, { categoryId })).rejects.toThrow();
  });

  it("seeds the PDF menu once with prices in centavos", async () => {
    const t = newTest();
    const first = await t.mutation(internal.menu.items.seedMenu, {});
    const second = await t.mutation(internal.menu.items.seedMenu, {});
    expect(first.seeded).toBe(true);
    expect(second.seeded).toBe(false);
    const chicken = await t.run((ctx) =>
      // eslint-disable-next-line @convex-dev/no-filter-in-query -- tiny test dataset
      ctx.db.query("menuItems").filter((q) => q.eq(q.field("name"), "Fried Chicken")).first(),
    );
    expect(chicken?.variants).toEqual([
      { label: "Half", price: 39000 },
      { label: "Whole", price: 78000 },
    ]);
  });
});
