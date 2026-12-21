import { useFieldArray, useWatch, type Control } from "react-hook-form";
import { Package, Plus, X } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import type { ItemFormValues } from "../_lib/item-form.ts";

/** Stock taken from inventory each time one serving of this size is ordered. */
export default function IngredientsField({
  control,
  variantIndex,
  inventory,
  sizeLabel,
}: {
  control: Control<ItemFormValues>;
  variantIndex: number;
  inventory: Doc<"inventoryItems">[];
  sizeLabel: string;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `variants.${variantIndex}.ingredients`,
  });
  const picked = useWatch({ control, name: `variants.${variantIndex}.ingredients` });
  const unitFor = (i: number) => inventory.find((s) => s._id === picked?.[i]?.inventoryItemId)?.unit ?? "";

  return (
    <div className="space-y-2 rounded-xl border border-dashed bg-muted/40 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Package className="size-3.5" />
        Uses from inventory{sizeLabel ? ` per ${sizeLabel}` : " per order"}
      </p>
      {fields.map((f, i) => (
          <div key={f.id} className="flex items-start gap-2">
            <FormField
              control={control}
              name={`variants.${variantIndex}.ingredients.${i}.inventoryItemId`}
              render={({ field }) => (
                <FormItem className="min-w-0 flex-1">
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full cursor-pointer bg-card">
                        <SelectValue placeholder="Pick stock item" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {inventory.map((s) => (
                        <SelectItem key={s._id} value={s._id}>
                          {s.name} ({s.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name={`variants.${variantIndex}.ingredients.${i}.quantity`}
              render={({ field }) => (
                <FormItem className="w-24">
                  <FormControl>
                    <Input inputMode="decimal" placeholder="6" className="bg-card" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <span className="w-10 truncate pt-2 text-xs text-muted-foreground">{unitFor(i)}</span>
            <Button type="button" size="icon" variant="ghost" aria-label="Remove stock item" onClick={() => remove(i)}>
              <X />
            </Button>
          </div>
      ))}
      {inventory.length === 0 ? (
        <p className="text-xs text-muted-foreground">Add items on the Inventory page first.</p>
      ) : (
        fields.length < 20 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => append({ inventoryItemId: "", quantity: "" })}
          >
            <Plus /> Add stock item
          </Button>
        )
      )}
    </div>
  );
}
