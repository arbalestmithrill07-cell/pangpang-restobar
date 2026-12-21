import { ConvexError } from "convex/values";

export const MAX_QUANTITY = 1_000_000;

function badRequest(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

export function cleanText(raw: string, what: string, max: number): string {
  const text = raw.trim().replace(/\s+/g, " ");
  if (!text) badRequest(`${what} is required`);
  if (text.length > max) badRequest(`${what} must be ${max} characters or less`);
  return text;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Validates a quantity: finite, 0..MAX, rounded to 2 decimals. */
export function cleanQuantity(raw: number, what: string, opts: { positive: boolean }): number {
  if (!Number.isFinite(raw)) badRequest(`${what} must be a valid number`);
  const value = round2(raw);
  if (opts.positive && value <= 0) badRequest(`${what} must be more than 0`);
  if (value < 0) badRequest(`${what} cannot be negative`);
  if (value > MAX_QUANTITY) badRequest(`${what} must be ${MAX_QUANTITY.toLocaleString("en-US")} or less`);
  return value;
}

/** Cost per unit in centavos: whole number, 0..₱1,000,000. */
export function cleanUnitCost(raw: number | undefined): number | undefined {
  if (raw === undefined) return undefined;
  if (!Number.isInteger(raw) || raw < 0) badRequest("Cost per unit must be a valid amount");
  if (raw > 100_000_000) badRequest("Cost per unit is too large");
  return raw;
}

/** Value lost in centavos for a spoiled quantity. */
export function spoilageCost(quantity: number, unitCost: number): number {
  return Math.round(quantity * unitCost);
}

export function cleanReason(raw: string | undefined): string | undefined {
  const text = raw?.trim();
  if (!text) return undefined;
  if (text.length > 200) badRequest("Reason must be 200 characters or less");
  return text;
}
