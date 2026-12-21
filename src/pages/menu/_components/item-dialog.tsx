import { useEffect } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "convex/react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import type { MenuCategory, MenuItem } from "../_lib/types.ts";
import {
  itemFormDefaults as defaults,
  hasUnlinkedSize,
  itemSchema as schema,
  toItemPayload,
} from "../_lib/item-form.ts";
import type { ItemFormValues as FormValues } from "../_lib/item-form.ts";
import IngredientsField from "./ingredients-field.tsx";
import AutoStockField from "./auto-stock-field.tsx";

export default function ItemDialog({
  open,
  onOpenChange,
  item,
  categories,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem | null;
  categories: MenuCategory[];
  defaultCategoryId: string;
}) {
  const createItem = useMutation(api.menu.items.createItem);
  const updateItem = useMutation(api.menu.items.updateItem);
  // Only subscribe while the dialog is open
  const inventory = useQuery(api.inventory.items.list, open ? {} : "skip");
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults(item, defaultCategoryId),
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "variants" });
  const labels = useWatch({ control: form.control, name: "variants" });

  // Reset the form each time the dialog opens for a different item
  useEffect(() => {
    if (open) form.reset(defaults(item, defaultCategoryId));
  }, [open, item, defaultCategoryId, form]);

  const onSubmit = async (values: FormValues) => {
    // Only auto-register when there is actually an unlinked size to register
    const payload = toItemPayload({ ...values, autoStock: values.autoStock && hasUnlinkedSize(values.variants) });
    try {
      if (item) {
        await updateItem({ itemId: item._id, ...payload });
        toast.success("Item updated");
      } else {
        await createItem(payload);
        toast.success("Item added");
      }
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save item"));
    }
  };

  const multi = fields.length > 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">
            {item ? "Edit item" : "New menu item"}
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
                    <Input placeholder="Crispy Pata" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full cursor-pointer">
                        <SelectValue placeholder="Pick a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} placeholder="500 grams, good for 3" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <p className="text-sm font-medium">{multi ? "Sizes and prices" : "Price"}</p>
              {fields.map((f, i) => (
                <div key={f.id} className="space-y-2">
                <div className="flex items-start gap-2">
                  {multi && (
                    <FormField
                      control={form.control}
                      name={`variants.${i}.label`}
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder={i === 0 ? "Half" : "Whole"} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  <FormField
                    control={form.control}
                    name={`variants.${i}.price`}
                    render={({ field }) => (
                      <FormItem className={multi ? "w-32" : "flex-1"}>
                        <FormControl>
                          <div className="relative">
                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                              ₱
                            </span>
                            <Input inputMode="decimal" placeholder="350" className="pl-7" {...field} />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {multi && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Remove size"
                      onClick={() => remove(i)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <IngredientsField
                  control={form.control}
                  variantIndex={i}
                  inventory={inventory ?? []}
                  sizeLabel={multi ? (labels[i]?.label.trim() ?? "") : ""}
                />
                </div>
              ))}
              {fields.length < 10 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => append({ label: "", price: "", ingredients: [] })}
                >
                  <Plus /> Add size or option
                </Button>
              )}
            </div>

            {hasUnlinkedSize(labels) && <AutoStockField control={form.control} />}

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
