import { useWatch, type Control } from "react-hook-form";
import { PackagePlus } from "lucide-react";
import { Input } from "@/components/ui/input.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import type { ItemFormValues } from "../_lib/item-form.ts";

/** Lets admins register unlinked sizes as new inventory items when saving. */
export default function AutoStockField({ control }: { control: Control<ItemFormValues> }) {
  const on = useWatch({ control, name: "autoStock" });
  return (
    <div className="space-y-3 rounded-xl border bg-accent/40 p-3">
      <FormField
        control={control}
        name="autoStock"
        render={({ field }) => (
          <FormItem className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <FormLabel className="flex items-center gap-1.5">
                <PackagePlus className="size-4 text-primary" />
                Add to inventory automatically
              </FormLabel>
              <p className="text-xs text-muted-foreground">
                Sizes without a stock item get their own, starting at 0. 1 is used per order.
              </p>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} className="cursor-pointer" />
            </FormControl>
          </FormItem>
        )}
      />
      {on && (
        <div className="flex gap-2">
          <FormField
            control={control}
            name="stockUnit"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel className="text-xs">Counted in</FormLabel>
                <FormControl>
                  <Input placeholder="pcs, bottles, servings" className="bg-card" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="stockLowAt"
            render={({ field }) => (
              <FormItem className="w-32">
                <FormLabel className="text-xs">Low stock at</FormLabel>
                <FormControl>
                  <Input inputMode="decimal" placeholder="5" className="bg-card" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      )}
    </div>
  );
}
