import { ConvexError } from "convex/values";

import type { Id } from "../_generated/dataModel.d.ts";

export type Variant = {
  label: string;
  price: number;
  ingredients?: { inventoryItemId: Id<"inventoryItems">; quantity: number }[];
};

export const MAX_VARIANTS = 10;
// 1,000,000 pesos, a sanity cap
export const MAX_PRICE_CENTAVOS = 100_000_000;

function badRequest(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

export function cleanName(raw: string, what: string, max = 100): string {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) badRequest(`${what} is required`);
  if (name.length > max) badRequest(`${what} must be ${max} characters or less`);
  return name;
}

export function cleanDescription(raw: string | undefined): string | undefined {
  const text = raw?.trim();
  if (!text) return undefined;
  if (text.length > 300) badRequest("Description must be 300 characters or less");
  return text;
}

/**
 * Validates sizes/options. A single-price item may leave its label blank;
 * items with several options need a unique label for each.
 */
export function cleanVariants(raw: Variant[]): Variant[] {
  if (raw.length === 0) badRequest("Add at least one price");
  if (raw.length > MAX_VARIANTS) badRequest(`Up to ${MAX_VARIANTS} sizes/options allowed`);

  const variants = raw.map((v) => ({ label: v.label.trim(), price: v.price }));
  const seen = new Set<string>();
  for (const v of variants) {
    if (!Number.isInteger(v.price) || v.price < 0 || v.price > MAX_PRICE_CENTAVOS) {
      badRequest("Prices must be valid amounts of 0 or more");
    }
    if (v.label.length > 40) badRequest("Size/option names must be 40 characters or less");
    if (variants.length > 1) {
      if (!v.label) badRequest("Name each size/option (e.g. Half, Whole)");
      const key = v.label.toLowerCase();
      if (seen.has(key)) badRequest(`"${v.label}" is listed twice`);
      seen.add(key);
    }
  }
  return variants;
}
