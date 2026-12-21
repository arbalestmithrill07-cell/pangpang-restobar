import { useState } from "react";
import { useMutation } from "convex/react";
import { Lock, Minus, Plus, Receipt, Tag, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { Button } from "@/components/ui/button.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import DiscountDialog from "./discount-dialog.tsx";
import PaymentDialog from "./payment-dialog.tsx";
import { describeDiscount, type OrderDetail, type OrderLine } from "../_lib/types.ts";
import { buildOrderReceipt, receiptFilename } from "../_lib/receipt.ts";
import PdfButton from "@/components/pdf-button.tsx";
import { warnLowStock } from "../_lib/stock-warning.ts";

function LineRow({ line, canEdit }: { line: OrderLine; canEdit: boolean }) {
  const setQty = useMutation(api.orders.orders.setLineQuantity);
  const change = async (quantity: number) => {
    try {
      warnLowStock(await setQty({ orderItemId: line._id, quantity }));
    } catch (e) {
      toast.error(errorMessage(e, "Could not update item"));
    }
  };
  return (
    <div className="flex items-start gap-2 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug font-medium">{line.name}</p>
        <p className="text-xs text-muted-foreground">
          {line.variantLabel && `${line.variantLabel} · `}
          {formatPeso(line.unitPrice)}
          {line.note && ` · ${line.note}`}
        </p>
      </div>
      {canEdit ? (
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" className="size-7" aria-label="Less" onClick={() => change(line.quantity - 1)}>
            {line.quantity === 1 ? <Trash2 className="size-3.5 text-destructive" /> : <Minus className="size-3.5" />}
          </Button>
          <span className="w-6 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
          <Button size="icon" variant="ghost" className="size-7" aria-label="More" onClick={() => change(line.quantity + 1)}>
            <Plus className="size-3.5" />
          </Button>
        </div>
      ) : (
        <span className="w-10 text-center text-sm font-semibold tabular-nums">×{line.quantity}</span>
      )}
      <p className="w-20 text-right text-sm font-semibold tabular-nums">{formatPeso(line.unitPrice * line.quantity)}</p>
    </div>
  );
}

/** The running bill: items, discount, total, and bill-out actions. */
export default function BillPanel({ order, onClosed }: { order: OrderDetail; onClosed: () => void }) {
  const [discountOpen, setDiscountOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const { isAdmin } = useCurrentUser();
  const isOpen = order.status === "open";
  // Staff only add items from the menu; changing the bill is admin-only
  const canEdit = isOpen && isAdmin;
  // Discounts are allowed for every approved team member
  const canDiscount = isOpen;

  return (
    <div className="flex flex-col rounded-2xl border bg-card">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <Receipt className="size-4 text-primary" />
        <p className="font-semibold">Bill</p>
        <span className="text-sm text-muted-foreground">· {order.itemCount} item{order.itemCount === 1 ? "" : "s"}</span>
        <PdfButton
          className="ml-auto h-8"
          variant="ghost"
          label={isOpen ? "Print bill" : "Receipt"}
          disabled={order.lines.length === 0}
          build={() => buildOrderReceipt(order)}
          filename={receiptFilename(order)}
        />
      </div>

      <div className="max-h-[50svh] divide-y overflow-y-auto px-4 lg:max-h-[calc(100svh-24rem)]">
        {order.lines.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Tap a price on the menu to add it here.</p>
        ) : (
          order.lines.map((line) => <LineRow key={line._id} line={line} canEdit={canEdit} />)
        )}
      </div>
      {isOpen && !isAdmin && order.lines.length > 0 && (
        <p className="flex items-center gap-1.5 border-t px-4 py-2 text-xs text-muted-foreground">
          <Lock className="size-3" /> Ask an admin to change or remove items.
        </p>
      )}

      <div className="space-y-1.5 border-t px-4 py-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Subtotal</span>
          <span className="tabular-nums">{formatPeso(order.subtotal)}</span>
        </div>
        {order.discount && (
          <div className="flex justify-between gap-2 text-chart-3">
            <span className="truncate">{describeDiscount(order.discount)}</span>
            <span className="shrink-0 tabular-nums">−{formatPeso(order.discountAmount)}</span>
          </div>
        )}
        <Separator className="my-2" />
        <div className="flex items-end justify-between">
          <span className="font-semibold">Total</span>
          <span className="font-display text-3xl text-primary tabular-nums">{formatPeso(order.total)}</span>
        </div>
      </div>

      {isOpen && (
        <div className={cn("grid gap-2 border-t p-3", canDiscount && "grid-cols-2")}>
          {canDiscount && (
            <Button variant="secondary" disabled={order.lines.length === 0} onClick={() => setDiscountOpen(true)}>
              <Tag /> {order.discount ? "Edit discount" : "Discount"}
            </Button>
          )}
          <Button disabled={order.lines.length === 0} onClick={() => setPayOpen(true)}>
            Bill out
          </Button>
        </div>
      )}

      {canDiscount && discountOpen && <DiscountDialog open onOpenChange={setDiscountOpen} order={order} />}
      {isOpen && payOpen && <PaymentDialog open onOpenChange={setPayOpen} order={order} onPaid={onClosed} />}
    </div>
  );
}
