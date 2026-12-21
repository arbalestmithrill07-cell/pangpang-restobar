import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { pesosToCentavos } from "@/lib/money.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Dialog,
  DialogContent,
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
import type { InventoryItem } from "../_lib/types.ts";

const qtyString = z
  .string()
  .trim()
  .refine((s) => /^\d+(\.\d{1,2})?$/.test(s), "Use a number like 5 or 2.5");

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "60 characters or less"),
  unit: z.string().trim().min(1, "Enter a unit").max(20, "20 characters or less"),
  lowStockAt: qtyString,
  quantity: z.string().trim().refine((s) => s === "" || /^\d+(\.\d{1,2})?$/.test(s), "Use a number like 5 or 2.5"),
  unitCost: z.string().trim().refine((s) => s === "" || /^\d+(\.\d{1,2})?$/.test(s), "Use a peso amount like 320"),
});
type FormValues = z.infer<typeof schema>;

function defaults(item: InventoryItem | null): FormValues {
  return item
    ? {
        name: item.name,
        unit: item.unit,
        lowStockAt: String(item.lowStockAt),
        quantity: "",
        unitCost: item.unitCost !== undefined ? String(item.unitCost / 100) : "",
      }
    : { name: "", unit: "", lowStockAt: "0", quantity: "", unitCost: "" };
}

export default function InventoryItemDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
}) {
  const create = useMutation(api.inventory.items.create);
  const update = useMutation(api.inventory.items.update);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults(item) });

  useEffect(() => {
    if (open) form.reset(defaults(item));
  }, [open, item, form]);

  const onSubmit = async (values: FormValues) => {
    const base = {
      name: values.name,
      unit: values.unit,
      lowStockAt: Number(values.lowStockAt),
      unitCost: values.unitCost ? pesosToCentavos(Number(values.unitCost)) : undefined,
    };
    try {
      if (item) {
        await update({ itemId: item._id, ...base });
        toast.success("Item updated");
      } else {
        await create({ ...base, quantity: values.quantity ? Number(values.quantity) : undefined });
        toast.success("Item added");
      }
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save item"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">
            {item ? "Edit item" : "New inventory item"}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Pork belly" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <FormControl>
                      <Input placeholder="kg, pcs, bottles" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lowStockAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Low stock at</FormLabel>
                    <FormControl>
                      <Input inputMode="decimal" placeholder="5" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="unitCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cost per unit in ₱ (optional)</FormLabel>
                  <FormControl>
                    <Input inputMode="decimal" placeholder="320" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {!item && (
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Starting quantity (optional)</FormLabel>
                    <FormControl>
                      <Input inputMode="decimal" placeholder="0" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {item ? "Save changes" : "Add item"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
