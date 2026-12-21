/** Money math for event packages. All amounts are centavos. */
export function packageTotal(pax: number, pricePerPax: number) {
  return pax * pricePerPax;
}

/** What the client still owes on the package after the downpayment. */
export function balanceDue(total: number, downpayment: number | undefined) {
  return Math.max(0, total - (downpayment ?? 0));
}

/** Adds the computed package figures shown across the Events pages. */
export function withBilling<
  T extends { pax: number; pricePerPax: number; downpayment?: number; billing?: "package" | "order" },
>(event: T) {
  const total = packageTotal(event.pax, event.pricePerPax);
  return {
    ...event,
    // Events made before billing types existed are package events
    billing: event.billing ?? "package",
    downpayment: event.downpayment ?? 0,
    packageTotal: total,
    balanceDue: balanceDue(total, event.downpayment),
  };
}
