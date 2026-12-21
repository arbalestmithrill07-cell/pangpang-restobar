import { ConvexError } from "convex/values";
import type { Infer } from "convex/values";
import type { discountValidator, paymentMethodValidator } from "../schema";

export type Discount = Infer<typeof discountValidator>;
export type PaymentMethod = Infer<typeof paymentMethodValidator>;

export const SENIOR_PWD_RATE = 0.2;
const MAX_GUESTS = 500;
// 1,000,000 pesos sanity cap
const MAX_AMOUNT = 100_000_000;

function bad(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

const isWhole = (n: number) => Number.isInteger(n);

function cleanReason(reason: string | undefined): string | undefined {
  const text = reason?.trim();
  if (!text) return undefined;
  if (text.length > 80) bad("Discount reason must be 80 characters or less");
  return text;
}

export function validateDiscount(d: Discount): Discount {
  switch (d.type) {
    case "senior_pwd":
      if (!isWhole(d.guests) || d.guests < 1 || d.guests > MAX_GUESTS) {
        bad("Enter the total number of guests sharing the bill");
      }
      if (!isWhole(d.qualified) || d.qualified < 1 || d.qualified > d.guests) {
        bad("Senior/PWD guests must be between 1 and the total guests");
      }
      return { type: d.type, qualified: d.qualified, guests: d.guests };
    case "percent":
      if (!(d.percent > 0 && d.percent <= 100)) bad("Percent must be more than 0 and up to 100");
      return { type: d.type, percent: d.percent, reason: cleanReason(d.reason) };
    case "fixed":
      if (!isWhole(d.amount) || d.amount <= 0 || d.amount > MAX_AMOUNT) {
        bad("Enter a valid discount amount");
      }
      return { type: d.type, amount: d.amount, reason: cleanReason(d.reason) };
  }
}

/** Discount in centavos, never more than the subtotal. */
export function computeDiscount(subtotal: number, d: Discount | undefined): number {
  if (!d || subtotal <= 0) return 0;
  let amount: number;
  switch (d.type) {
    case "senior_pwd":
      amount = Math.round(((subtotal * d.qualified) / d.guests) * SENIOR_PWD_RATE);
      break;
    case "percent":
      amount = Math.round((subtotal * d.percent) / 100);
      break;
    case "fixed":
      amount = d.amount;
      break;
  }
  return Math.min(Math.max(amount, 0), subtotal);
}

/** Cash must cover the total; GCash and card are recorded as exact payments. */
export function settlePayment(
  total: number,
  method: PaymentMethod,
  tendered: number,
): { tendered: number; change: number } {
  if (method !== "cash") return { tendered: total, change: 0 };
  if (!isWhole(tendered) || tendered < 0 || tendered > MAX_AMOUNT) bad("Enter the cash received");
  if (tendered < total) bad("Cash received is less than the total");
  return { tendered, change: tendered - total };
}
