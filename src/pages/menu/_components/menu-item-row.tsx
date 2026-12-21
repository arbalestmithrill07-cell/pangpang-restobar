import { useMutation } from "convex/react";
import { EyeOff, PackageX, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import type { MenuItem } from "../_lib/types.ts";

export default function MenuItemRow({
  item,
  isAdmin,
  onEdit,
}: {
  item: MenuItem;
  isAdmin: boolean;
  onEdit: (item: MenuItem) => void;
}) {
  const setAvailability = useMutation(api.menu.items.setAvailability);
  const deleteItem = useMutation(api.menu.items.deleteItem);
  const single = item.variants.length === 1 && !item.variants[0].label;
  // Sizes with no stock link won't reduce inventory when ordered
  const unlinked = item.variants.filter((v) => !v.ingredients?.length).length;

  const toggle = async (isAvailable: boolean) => {
    try {
      await setAvailability({ itemId: item._id, isAvailable });
      toast.success(isAvailable ? `${item.name} is back on the menu` : `${item.name} hidden`);
    } catch (e) {
      toast.error(errorMessage(e, "Could not update item"));
    }
  };

  const remove = async () => {
    try {
      await deleteItem({ itemId: item._id });
      toast.success("Item deleted");
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete item"));
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center",
        !item.isAvailable && "border-dashed bg-muted/40",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={cn("font-semibold", !item.isAvailable && "text-muted-foreground")}>
            {item.name}
          </p>
          {isAdmin && unlinked > 0 && (
            <Badge
              variant="secondary"
              className="gap-1 bg-destructive/10 text-destructive"
              title="Ordering this won't reduce inventory until you link stock in Edit"
            >
              <PackageX />
              {unlinked === item.variants.length ? "No stock linked" : `${unlinked} size${unlinked > 1 ? "s" : ""} not linked`}
            </Badge>
          )}
          {!item.isAvailable && (
            <Badge variant="secondary" className="gap-1">
              <EyeOff /> Hidden
            </Badge>
          )}
        </div>
        {item.description && (
          <p className="pt-0.5 text-sm text-muted-foreground">{item.description}</p>
        )}
        <div className="flex flex-wrap gap-1.5 pt-2">
          {single ? (
            <span className="font-display text-xl text-primary">
              {formatPeso(item.variants[0].price)}
            </span>
          ) : (
            item.variants.map((v) => (
              <span
                key={v.label}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs text-accent-foreground"
              >
                <span>{v.label}</span>
                <span className="font-bold">{formatPeso(v.price)}</span>
              </span>
            ))
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="flex items-center gap-1 self-end sm:self-center">
          <label className="flex cursor-pointer items-center gap-2 pr-2 text-xs text-muted-foreground">
            <Switch
              checked={item.isAvailable}
              onCheckedChange={toggle}
              aria-label="Available"
              className="cursor-pointer"
            />
            {item.isAvailable ? "Available" : "Hidden"}
          </label>
          <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => onEdit(item)}>
            <Pencil />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon" variant="ghost" aria-label="Delete" className="text-destructive hover:text-destructive">
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {item.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes it from the menu for good. To take it off temporarily, hide it instead.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={remove} className="bg-destructive text-white hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
