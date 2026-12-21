import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso, pesosToCentavos } from "@/lib/money.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { PAYMENT_LABELS, type OrderDetail, type PaymentMethod } from "../_lib/types.ts";
import { buildOrderReceipt, receiptFilename } from "../_lib/receipt.ts";
import { deliverPdf } from "@/lib/pdf/core.ts";

const METHODS: PaymentMethod[] = ["cash", "gcash", "card"];

/** Round-number cash shortcuts above the total, e.g. ₱500, ₱1,000. */
function quickCash(total: number): number[] {
  const steps = [10_000, 50_000, 100_000];
  const out = new Set<number>([total]);
  for (const s of steps) out.add(Math.ceil(total / s) * s);
  return [...out].filter((n) => n >= total).sort((a, b) => a - b).slice(0, 4);
}

export default function PaymentDialog({
  open,
  onOpenChange,
  order,
  onPaid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetail;
  onPaid: () => void;
}) {
  const payOrder = useMutation(api.orders.orders.payOrder);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cash, setCash] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);

  const tendered = cash.trim() ? pesosToCentavos(Number(cash)) : 0;
  const cashValid = Number.isFinite(tendered) && tendered >= order.total;
  const canPay = method !== "cash" || cashValid;

  const pay = async () => {
    setSaving(true);
    try {
      const { change } = await payOrder({
        orderId: order._id,
        method,
        tendered: method === "cash" ? tendered : order.total,
        reference: reference.trim() || undefined,
      });
      // Snapshot of the paid bill so the receipt can print after we leave this screen
      const paidOrder: OrderDetail = {
        ...order,
        status: "paid",
        closedAt: new Date().toISOString(),
        payment: {
          method,
          tendered: method === "cash" ? tendered : order.total,
          change,
          reference: reference.trim() || undefined,
        },
      };
      toast.success(change > 0 ? `Paid. Change: ${formatPeso(change)}` : "Paid. Table is free.", {
        duration: 15000,
        action: {
          label: "Print receipt",
          onClick: () => {
            buildOrderReceipt(paidOrder)
              .then((doc) => deliverPdf(doc, receiptFilename(paidOrder), "print"))
              .catch(() => toast.error("Could not create the receipt"));
          },
        },
      });
      onOpenChange(false);
      onPaid();
    } catch (e) {
      toast.error(errorMessage(e, "Could not record payment"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">Bill out · {order.label}</DialogTitle>
          <DialogDescription>Amount due</DialogDescription>
        </DialogHeader>
        <p className="font-display text-5xl text-primary">{formatPeso(order.total)}</p>

        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={cn(
                "cursor-pointer rounded-lg py-2 text-sm font-semibold transition-colors",
                method === m ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {PAYMENT_LABELS[m]}
            </button>
          ))}
        </div>

        {method === "cash" ? (
          <div className="space-y-2">
            <Label htmlFor="cash">Cash received (₱)</Label>
            <Input id="cash" inputMode="decimal" autoFocus placeholder="1000" value={cash} onChange={(e) => setCash(e.target.value)} />
            <div className="flex flex-wrap gap-1.5">
              {quickCash(order.total).map((n) => (
                <Button key={n} size="sm" variant="secondary" type="button" onClick={() => setCash(String(n / 100))}>
                  {formatPeso(n)}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-accent px-4 py-3 text-accent-foreground">
              <span className="text-sm font-medium">Change</span>
              <span className="font-display text-2xl">
                {cash.trim() ? (cashValid ? formatPeso(tendered - order.total) : "Not enough") : "—"}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="ref">Reference number (optional)</Label>
            <Input id="ref" placeholder="1234 5678 9012" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
        )}

        <DialogFooter>
          <Button size="lg" className="w-full" disabled={!canPay || saving} onClick={pay}>
            Confirm payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
