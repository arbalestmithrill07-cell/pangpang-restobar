import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api.js";

export type OrderDetail = NonNullable<FunctionReturnType<typeof api.orders.orders.getOrder>>;
export type OrderLine = OrderDetail["lines"][number];
export type Discount = NonNullable<OrderDetail["discount"]>;
export type PaymentMethod = "cash" | "gcash" | "card";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  gcash: "GCash",
  card: "Card",
};

export function describeDiscount(d: Discount): string {
  switch (d.type) {
    case "senior_pwd":
      return `Senior/PWD 20% (${d.qualified} of ${d.guests})`;
    case "percent":
      return `${d.percent}% off${d.reason ? ` · ${d.reason}` : ""}`;
    case "fixed":
      return `Fixed discount${d.reason ? ` · ${d.reason}` : ""}`;
  }
}
