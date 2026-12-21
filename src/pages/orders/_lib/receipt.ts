import { buildReceipt } from "@/lib/pdf/receipt.ts";
import { slug } from "@/lib/pdf/core.ts";
import { PAYMENT_LABELS, describeDiscount, type OrderDetail } from "./types.ts";

export function receiptFilename(order: OrderDetail): string {
  return `receipt-${slug(order.label)}-${order._id.slice(-6)}.pdf`;
}

export function buildOrderReceipt(order: OrderDetail) {
  return buildReceipt({
    orderId: order._id,
    label: order.label,
    guests: order.guests,
    status: order.status,
    openedAt: order.openedAt,
    closedAt: order.closedAt,
    servedBy: order.openedByName,
    lines: order.lines,
    subtotal: order.subtotal,
    discountLabel: order.discount ? describeDiscount(order.discount) : undefined,
    discountAmount: order.discountAmount,
    total: order.total,
    payment: order.payment && {
      methodLabel: PAYMENT_LABELS[order.payment.method],
      tendered: order.payment.tendered,
      change: order.payment.change,
      reference: order.payment.reference,
    },
  });
}
