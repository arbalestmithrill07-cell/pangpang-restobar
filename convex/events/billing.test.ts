import { describe, expect, it } from "vitest";
import { balanceDue, withBilling } from "./billing";

describe("balanceDue", () => {
  it("subtracts the downpayment from the package total", () => {
    expect(balanceDue(5_394_000, 1_000_000)).toBe(4_394_000);
  });

  it("treats a missing downpayment as zero", () => {
    expect(balanceDue(70_000, undefined)).toBe(70_000);
  });

  it("never goes below zero", () => {
    expect(balanceDue(70_000, 90_000)).toBe(0);
  });
});

describe("withBilling", () => {
  it("adds package total, downpayment and balance", () => {
    const e = withBilling({ pax: 60, pricePerPax: 89_900, downpayment: 2_000_000 });
    expect(e.packageTotal).toBe(5_394_000);
    expect(e.downpayment).toBe(2_000_000);
    expect(e.balanceDue).toBe(3_394_000);
  });
});
