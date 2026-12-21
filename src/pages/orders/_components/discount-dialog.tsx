import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { computeDiscount } from "@/convex/orders/pricing.ts";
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
import type { Discount, OrderDetail } from "../_lib/types.ts";

type Kind = Discount["type"];

const KINDS: { value: Kind; label: string }[] = [
  { value: "senior_pwd", label: "Senior / PWD" },
  { value: "percent", label: "Percent" },
  { value: "fixed", label: "Fixed amount" },
];


export default function DiscountDialog({
  open,
  onOpenChange,
  order,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderDetail;
}) {
  const setDiscount = useMutation(api.orders.orders.setDiscount);
  const current = order.discount;
  const [kind, setKind] = useState<Kind>(current?.type ?? "senior_pwd");
  const [qualified, setQualified] = useState(current?.type === "senior_pwd" ? String(current.qualified) : "1");
  const [guests, setGuests] = useState(String(current?.type === "senior_pwd" ? current.guests : order.guests));
  const [percent, setPercent] = useState(current?.type === "percent" ? String(current.percent) : "10");
  const [amount, setAmount] = useState(current?.type === "fixed" ? String(current.amount / 100) : "");
  const [reason, setReason] = useState(current && current.type !== "senior_pwd" ? (current.reason ?? "") : "");
  const [saving, setSaving] = useState(false);

  const build = (): Discount | null => {
    if (kind === "senior_pwd") {
      const q = Number(qualified);
      const g = Number(guests);
      if (!Number.isInteger(q) || !Number.isInteger(g) || q < 1 || g < 1 || q > g) return null;
      return { type: kind, qualified: q, guests: g };
    }
    if (kind === "percent") {
      const p = Number(percent);
      if (!(p > 0 && p <= 100)) return null;
      return { type: kind, percent: p, reason: reason.trim() || undefined };
    }
    const a = Number(amount);
    if (!(a > 0)) return null;
    return { type: kind, amount: pesosToCentavos(a), reason: reason.trim() || undefined };
  };

  const discount = build();
  // Same math as the server so the preview always matches the bill
  const discountAmount = computeDiscount(order.subtotal, discount ?? undefined);

  const save = async (value: Discount | null) => {
    setSaving(true);
    try {
      await setDiscount({ orderId: order._id, discount: value });
      toast.success(value ? "Discount applied" : "Discount removed");
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e, "Could not apply discount"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">Discount</DialogTitle>
          <DialogDescription>Subtotal {formatPeso(order.subtotal)}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => setKind(k.value)}
              className={cn(
                "cursor-pointer rounded-lg px-2 py-2 text-xs font-semibold transition-colors sm:text-sm",
                kind === k.value ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>

        {kind === "senior_pwd" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              20% off each senior citizen or PWD guest&apos;s equal share of the bill. Check their ID.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="qualified">Senior/PWD guests</Label>
                <Input id="qualified" inputMode="numeric" value={qualified} onChange={(e) => setQualified(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="guests">Total guests</Label>
                <Input id="guests" inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value)} />
              </div>
            </div>
          </div>
        )}
        {kind === "percent" && (
          <div className="space-y-1.5">
            <Label htmlFor="percent">Percent off</Label>
            <Input id="percent" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
          </div>
        )}
        {kind === "fixed" && (
          <div className="space-y-1.5">
            <Label htmlFor="amount">Amount off (₱)</Label>
            <Input id="amount" inputMode="decimal" placeholder="100" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        )}
        {kind !== "senior_pwd" && (
          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason (optional)</Label>
            <Input id="reason" placeholder="Promo, regular customer" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-accent px-4 py-3 text-accent-foreground">
          <span className="text-sm font-medium">Discount</span>
          <span className="font-display text-xl">
            {discount ? `−${formatPeso(discountAmount)}` : "Check the values"}
          </span>
        </div>

        <DialogFooter className="gap-2">
          {current && (
            <Button variant="ghost" className="text-destructive hover:text-destructive" disabled={saving} onClick={() => save(null)}>
              Remove discount
            </Button>
          )}
          <Button disabled={!discount || saving} onClick={() => save(discount)}>
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
