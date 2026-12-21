import { describe, expect, it } from "vitest";
import { computeDiscount, settlePayment, validateDiscount } from "./pricing";

describe("computeDiscount", () => {
  it("gives 20% off only the senior/PWD share of the bill", () => {
    // ₱1,000 bill, 1 of 4 guests is a senior: 20% of ₱250 = ₱50
    expect(computeDiscount(100_000, { type: "senior_pwd", qualified: 1, guests: 4 })).toBe(5_000);
    expect(computeDiscount(100_000, { type: "senior_pwd", qualified: 4, guests: 4 })).toBe(20_000);
  });

  it("applies percent and fixed discounts, capped at the subtotal", () => {
    expect(computeDiscount(39_000, { type: "percent", percent: 10 })).toBe(3_900);
    expect(computeDiscount(39_000, { type: "fixed", amount: 5_000 })).toBe(5_000);
    expect(computeDiscount(3_000, { type: "fixed", amount: 5_000 })).toBe(3_000);
    expect(computeDiscount(0, { type: "percent", percent: 50 })).toBe(0);
    expect(computeDiscount(10_000, undefined)).toBe(0);
  });

  it("rounds to whole centavos", () => {
    expect(computeDiscount(33_333, { type: "senior_pwd", qualified: 1, guests: 3 })).toBe(2_222);
  });
});

describe("validateDiscount", () => {
  it("rejects impossible values", () => {
    expect(() => validateDiscount({ type: "senior_pwd", qualified: 5, guests: 4 })).toThrow();
    expect(() => validateDiscount({ type: "senior_pwd", qualified: 0, guests: 4 })).toThrow();
    expect(() => validateDiscount({ type: "percent", percent: 0 })).toThrow();
    expect(() => validateDiscount({ type: "percent", percent: 120 })).toThrow();
    expect(() => validateDiscount({ type: "fixed", amount: -1 })).toThrow();
    expect(() => validateDiscount({ type: "fixed", amount: 10.5 })).toThrow();
  });
});

describe("settlePayment", () => {
  it("computes change for cash and rejects short cash", () => {
    expect(settlePayment(35_000, "cash", 50_000)).toEqual({ tendered: 50_000, change: 15_000 });
    expect(() => settlePayment(35_000, "cash", 30_000)).toThrow();
  });

  it("records GCash and card as exact", () => {
    expect(settlePayment(35_000, "gcash", 0)).toEqual({ tendered: 35_000, change: 0 });
  });
});
