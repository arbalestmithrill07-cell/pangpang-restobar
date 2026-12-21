import { useMutation } from "convex/react";
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, History, Pencil, Trash2, CircleSlash as TrashIcon } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { formatPeso } from "@/lib/money.ts";
import { errorMessage } from "@/lib/errors.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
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
import { formatQty, isLow } from "../_lib/types.ts";
import type { InventoryItem, StockKind } from "../_lib/types.ts";

export default function InventoryItemRow({
  item,
  isAdmin,
  onStock,
  onHistory,
  onEdit,
}: {
  item: InventoryItem;
  isAdmin: boolean;
  onStock: (item: InventoryItem, kind: StockKind) => void;
  onHistory: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
}) {
  const removeItem = useMutation(api.inventory.items.remove);
  const low = isLow(item);

  const remove = async () => {
    try {
      await removeItem({ itemId: item._id });
      toast.success("Item deleted");
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete item"));
    }
  };

  return (
    <div className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-4", low && "border-destructive/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold break-words">{item.name}</p>
            {item.quantity === 0 ? (
              <Badge variant="destructive">Out of stock</Badge>
            ) : (
              low && <Badge variant="destructive">Low stock</Badge>
            )}
          </div>
          <p className="pt-0.5 text-xs text-muted-foreground">
            Low stock at {formatQty(item.lowStockAt)} {item.unit}
            {item.unitCost !== undefined && ` · ${formatPeso(item.unitCost)} per ${item.unit}`}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className={cn("font-display text-3xl tabular-nums", low && "text-destructive")}>
            {formatQty(item.quantity)}
          </span>{" "}
          <span className="text-sm text-muted-foreground">{item.unit}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => onStock(item, "in")}>
          <ArrowDownToLine /> Stock in
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onStock(item, "out")}>
          <ArrowUpFromLine /> Stock out
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onStock(item, "adjust")}>
          <ClipboardCheck /> Count
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onStock(item, "spoil")}
          disabled={item.quantity <= 0}
        >
          <TrashIcon /> Spoiled
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => onHistory(item)}>
            <History /> History
          </Button>
          {isAdmin && (
            <>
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
                      This removes the item and its whole stock history for good.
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
