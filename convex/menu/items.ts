import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "../_generated/server";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { requireAdmin, requireApproved } from "../lib/auth";
import { variantValidator } from "../schema";
import { cleanDescription, cleanName, cleanVariants } from "./validation";
import { cleanIngredients } from "../inventory/usage";
import { autoLinkVariants, autoStockValidator } from "../inventory/autoStock";
import type { AutoStock } from "../inventory/autoStock";
import type { Variant } from "./validation";
import { SEED_MENU } from "./seedData";

/** Validates prices/labels, then each size's stock recipe. */
async function cleanVariantsWithIngredients(ctx: MutationCtx, raw: Variant[]): Promise<Variant[]> {
  const variants = cleanVariants(raw);
  const result: Variant[] = [];
  for (const [i, v] of variants.entries()) {
    const ingredients = await cleanIngredients(ctx, raw[i].ingredients);
    result.push(ingredients ? { ...v, ingredients } : v);
  }
  return result;
}

// The whole menu is small (~200 items), so it's read in one bounded query
const MAX_CATEGORIES = 100;
const MAX_ITEMS = 2000;

export const getMenu = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireApproved(ctx);
    const isAdmin = user.role === "admin";
    const categories = await ctx.db
      .query("menuCategories")
      .withIndex("by_sortOrder")
      .take(MAX_CATEGORIES);
    const items = await ctx.db.query("menuItems").take(MAX_ITEMS);
    const visible = isAdmin ? items : items.filter((i) => i.isAvailable);

    return categories.map((category) => ({
      ...category,
      items: visible
        .filter((i) => i.categoryId === category._id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }));
  },
});

async function nextItemSortOrder(ctx: MutationCtx, categoryId: Id<"menuCategories">) {
  const last = await ctx.db
    .query("menuItems")
    .withIndex("by_categoryId_and_sortOrder", (q) => q.eq("categoryId", categoryId))
    .order("desc")
    .first();
  return (last?.sortOrder ?? 0) + 1;
}

async function requireCategory(ctx: MutationCtx, id: Id<"menuCategories">) {
  const category = await ctx.db.get("menuCategories", id);
  if (!category) throw new ConvexError({ message: "Category not found", code: "NOT_FOUND" });
  return category;
}

async function requireItem(ctx: MutationCtx, id: Id<"menuItems">) {
  const item = await ctx.db.get("menuItems", id);
  if (!item) throw new ConvexError({ message: "Menu item not found", code: "NOT_FOUND" });
  return item;
}

export const createCategory = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const name = cleanName(args.name, "Category name", 60);
    const last = await ctx.db.query("menuCategories").withIndex("by_sortOrder").order("desc").first();
    return await ctx.db.insert("menuCategories", { name, sortOrder: (last?.sortOrder ?? 0) + 1 });
  },
});

export const renameCategory = mutation({
  args: { categoryId: v.id("menuCategories"), name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireCategory(ctx, args.categoryId);
    await ctx.db.patch("menuCategories", args.categoryId, {
      name: cleanName(args.name, "Category name", 60),
    });
    return null;
  },
});

export const deleteCategory = mutation({
  args: { categoryId: v.id("menuCategories") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireCategory(ctx, args.categoryId);
    const anyItem = await ctx.db
      .query("menuItems")
      .withIndex("by_categoryId_and_sortOrder", (q) => q.eq("categoryId", args.categoryId))
      .first();
    if (anyItem) {
      throw new ConvexError({
        message: "Move or delete the items in this category first",
        code: "CONFLICT",
      });
    }
    await ctx.db.delete("menuCategories", args.categoryId);
    return null;
  },
});

const itemFields = {
  categoryId: v.id("menuCategories"),
  name: v.string(),
  description: v.optional(v.string()),
  variants: v.array(variantValidator),
  // When set, sizes without a stock link are registered in inventory automatically
  autoStock: v.optional(autoStockValidator),
};

async function prepareVariants(ctx: MutationCtx, name: string, raw: Variant[], autoStock?: AutoStock) {
  const variants = await cleanVariantsWithIngredients(ctx, raw);
  return autoStock ? await autoLinkVariants(ctx, name, variants, autoStock) : variants;
}

export const createItem = mutation({
  args: itemFields,
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireCategory(ctx, args.categoryId);
    const name = cleanName(args.name, "Item name");
    return await ctx.db.insert("menuItems", {
      categoryId: args.categoryId,
      name,
      description: cleanDescription(args.description),
      variants: await prepareVariants(ctx, name, args.variants, args.autoStock),
      isAvailable: true,
      sortOrder: await nextItemSortOrder(ctx, args.categoryId),
    });
  },
});

export const updateItem = mutation({
  args: { itemId: v.id("menuItems"), ...itemFields },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const item = await requireItem(ctx, args.itemId);
    await requireCategory(ctx, args.categoryId);
    const movedCategory = item.categoryId !== args.categoryId;
    const name = cleanName(args.name, "Item name");
    await ctx.db.patch("menuItems", args.itemId, {
      categoryId: args.categoryId,
      name,
      description: cleanDescription(args.description),
      variants: await prepareVariants(ctx, name, args.variants, args.autoStock),
      ...(movedCategory ? { sortOrder: await nextItemSortOrder(ctx, args.categoryId) } : {}),
    });
    return null;
  },
});

export const setAvailability = mutation({
  args: { itemId: v.id("menuItems"), isAvailable: v.boolean() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireItem(ctx, args.itemId);
    await ctx.db.patch("menuItems", args.itemId, { isAvailable: args.isAvailable });
    return null;
  },
});

export const deleteItem = mutation({
  args: { itemId: v.id("menuItems") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await requireItem(ctx, args.itemId);
    await ctx.db.delete("menuItems", args.itemId);
    return null;
  },
});

/** Loads the PDF menu. Skips if any category already exists, so it is safe to re-run. */
export const seedMenu = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("menuCategories").first();
    if (existing) return { seeded: false, items: 0 };

    let count = 0;
    for (const [ci, category] of SEED_MENU.entries()) {
      const categoryId = await ctx.db.insert("menuCategories", {
        name: category.name,
        sortOrder: ci + 1,
      });
      for (const [ii, item] of category.items.entries()) {
        const variants = item.variants ?? [["", item.price ?? 0]];
        await ctx.db.insert("menuItems", {
          categoryId,
          name: item.name,
          description: item.description,
          variants: variants.map(([label, pesos]) => ({ label, price: pesos * 100 })),
          isAvailable: true,
          sortOrder: ii + 1,
        });
        count++;
      }
    }
    return { seeded: true, items: count };
  },
});
