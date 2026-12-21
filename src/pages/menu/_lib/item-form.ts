import { z } from "zod";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { centavosToPesos, pesosToCentavos } from "@/lib/money.ts";
import type { MenuItem } from "./types.ts";

const priceString = z
  .string()
  .trim()
  .min(1, "Enter a price")
  .refine((s) => /^\d+(\.\d{1,2})?$/.test(s), "Use a number like 350 or 99.50");

const ingredientSchema = z.object({
  inventoryItemId: z.string().min(1, "Pick an item"),
  quantity: z
    .string()
    .trim()
    .min(1, "Amount")
    .refine((s) => /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0, "Use a number like 6 or 0.25"),
});

export const itemSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a name").max(100),
    categoryId: z.string().min(1, "Pick a category"),
    description: z.string().max(300),
    variants: z
      .array(
        z.object({
          label: z.string().max(40),
          price: priceString,
          ingredients: z.array(ingredientSchema).max(20),
        }),
      )
      .min(1)
      .max(10),
    // Register unlinked sizes in inventory on save
    autoStock: z.boolean(),
    stockUnit: z.string().trim().max(20),
    stockLowAt: z.string().trim(),
  })
  .superRefine((val, ctx) => {
    if (val.autoStock) {
      if (!val.stockUnit) ctx.addIssue({ code: "custom", message: "Enter a unit", path: ["stockUnit"] });
      if (!/^\d+(\.\d{1,2})?$/.test(val.stockLowAt)) {
        ctx.addIssue({ code: "custom", message: "Use a number like 5", path: ["stockLowAt"] });
      }
    }
    val.variants.forEach((v, i) => {
      if (val.variants.length > 1 && !v.label.trim()) {
        ctx.addIssue({ code: "custom", message: "Name this size", path: ["variants", i, "label"] });
      }
      const seen = new Set<string>();
      v.ingredients.forEach((ing, j) => {
        if (ing.inventoryItemId && seen.has(ing.inventoryItemId)) {
          ctx.addIssue({
            code: "custom",
            message: "Listed twice",
            path: ["variants", i, "ingredients", j, "inventoryItemId"],
          });
        }
        seen.add(ing.inventoryItemId);
      });
    });
  });

export type ItemFormValues = z.infer<typeof itemSchema>;

export function itemFormDefaults(item: MenuItem | null, categoryId: string): ItemFormValues {
  // New items are registered in inventory by default; edits only when the admin opts in
  const stockDefaults = { autoStock: !item, stockUnit: "pcs", stockLowAt: "5" };
  if (!item) {
    return {
      name: "",
      categoryId,
      description: "",
      variants: [{ label: "", price: "", ingredients: [] }],
      ...stockDefaults,
    };
  }
  return {
    ...stockDefaults,
    name: item.name,
    categoryId: item.categoryId,
    description: item.description ?? "",
    variants: item.variants.map((v) => ({
      label: v.label,
      price: String(centavosToPesos(v.price)),
      ingredients: (v.ingredients ?? []).map((ing) => ({
        inventoryItemId: ing.inventoryItemId,
        quantity: String(ing.quantity),
      })),
    })),
  };
}

export function toItemPayload(values: ItemFormValues) {
  return {
    name: values.name,
    categoryId: values.categoryId as Id<"menuCategories">,
    description: values.description || undefined,
    variants: values.variants.map((v) => ({
      label: v.label.trim(),
      price: pesosToCentavos(Number(v.price)),
      ingredients: v.ingredients.map((ing) => ({
        inventoryItemId: ing.inventoryItemId as Id<"inventoryItems">,
        quantity: Number(ing.quantity),
      })),
    })),
    autoStock: values.autoStock
      ? { unit: values.stockUnit, lowStockAt: Number(values.stockLowAt) }
      : undefined,
  };
}

/** True when at least one size has no stock link yet. */
export function hasUnlinkedSize(variants: ItemFormValues["variants"] | undefined): boolean {
  return (variants ?? []).some((v) => v.ingredients.length === 0);
}
