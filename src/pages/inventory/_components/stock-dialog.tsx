import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso, pesosToCentavos } from "@/lib/money.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form.tsx";
import { formatQty } from "../_lib/types.ts";
import type { InventoryItem, StockKind } from "../_lib/types.ts";

const NUMBER = /^\d+(\.\d{1,2})?$/;

const schema = z.object({
  amount: z.string().trim().min(1, "Enter an amount").refine((s) => NUMBER.test(s), "Use a number like 5 or 2.5"),
  reason: z.string().max(200),
  unitCost: z.string().trim().refine((s) => s === "" || NUMBER.test(s), "Use a peso amount like 320"),
});
type FormValues = z.infer<typeof schema>;

const COPY: Record<StockKind, { title: string; label: string; submit: string; placeholder: string }> = {
  in: { title: "Stock in", label: "Amount received", submit: "Add stock", placeholder: "Delivery from supplier" },
  out: { title: "Stock out", label: "Amount used", submit: "Remove stock", placeholder: "Used in kitchen" },
  adjust: { title: "Count stock", label: "Counted quantity", submit: "Save count", placeholder: "End-of-day count" },
  spoil: { title: "Record spoilage", label: "Amount spoiled", submit: "Record spoilage", placeholder: "Expired, dropped, left out..." },
};

function defaults(item: InventoryItem | null): FormValues {
  return {
    amount: "",
    reason: "",
    unitCost: item?.unitCost !== undefined ? String(item.unitCost / 100) : "",
  };
}

export default function StockDialog({
  item,
  kind,
  onClose,
}: {
  item: InventoryItem | null;
  kind: StockKind;
  onClose: () => void;
}) {
  const adjustStock = useMutation(api.inventory.items.adjustStock);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults(item) });
  const [amount, unitCost] = useWatch({ control: form.control, name: ["amount", "unitCost"] });

  // Start with a clean form each time the dialog opens
  useEffect(() => {
    if (item) form.reset(defaults(item));
  }, [item, kind, form]);

  const copy = COPY[kind];
  const isSpoil = kind === "spoil";
  const loss =
    isSpoil && NUMBER.test(amount.trim()) && NUMBER.test(unitCost.trim())
      ? Math.round(Number(amount) * pesosToCentavos(Number(unitCost)))
      : null;

  const onSubmit = async (values: FormValues) => {
    if (!item) return;
    if (isSpoil && !values.unitCost) {
      form.setError("unitCost", { message: "Enter the cost per unit" });
      return;
    }
    try {
      const balance = await adjustStock({
        itemId: item._id,
        kind,
        amount: Number(values.amount),
        reason: values.reason.trim() || undefined,
        unitCost: isSpoil ? pesosToCentavos(Number(values.unitCost)) : undefined,
      });
      toast.success(
        isSpoil && loss !== null
          ? `${formatPeso(loss)} spoilage recorded. ${formatQty(balance)} ${item.unit} left`
          : `${item.name}: ${formatQty(balance)} ${item.unit} on hand`,
      );
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Could not update stock"));
    }
  };

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">{copy.title}</DialogTitle>
          {item && (
            <DialogDescription>
              {item.name} - currently {formatQty(item.quantity)} {item.unit}
              {isSpoil && ". The lost value is saved as an expense."}
            </DialogDescription>
          )}
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className={isSpoil ? "grid grid-cols-2 gap-3" : ""}>
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {copy.label} {item && <span className="text-muted-foreground">({item.unit})</span>}
                    </FormLabel>
                    <FormControl>
                      <Input inputMode="decimal" placeholder="0" autoFocus className="h-12 text-lg" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isSpoil && (
                <FormField
                  control={form.control}
                  name="unitCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cost per {item?.unit ?? "unit"} (₱)</FormLabel>
                      <FormControl>
                        <Input inputMode="decimal" placeholder="320" className="h-12 text-lg" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
            {isSpoil && (
              <div className="flex items-center justify-between rounded-xl bg-destructive/10 px-4 py-3">
                <span className="text-sm font-medium">Value lost</span>
                <span className="font-display text-2xl tracking-wide text-destructive">
                  {loss === null ? "—" : formatPeso(loss)}
                </span>
              </div>
            )}
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder={copy.placeholder} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={isSpoil ? "destructive" : "default"}
                disabled={form.formState.isSubmitting}
              >
                {copy.submit}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
