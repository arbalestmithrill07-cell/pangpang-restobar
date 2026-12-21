import { usePaginatedQuery } from "convex/react";
import { format } from "date-fns";
import { History } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { formatPeso } from "@/lib/money.ts";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { formatQty } from "../_lib/types.ts";
import type { InventoryItem } from "../_lib/types.ts";

const KIND_LABEL = {
  in: "Stock in",
  out: "Stock out",
  adjust: "Count",
  spoil: "Spoiled",
  sale: "Used by order",
} as const;

function HistoryList({ item }: { item: InventoryItem }) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.inventory.items.history,
    { itemId: item._id },
    { initialNumItems: 20 },
  );

  if (status === "LoadingFirstPage") {
    return (
      <div className="space-y-3 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><History /></EmptyMedia>
          <EmptyTitle>No history yet</EmptyTitle>
          <EmptyDescription>Stock changes will show up here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="space-y-2 overflow-y-auto p-4">
      {results.map((m) => (
        <div key={m._id} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {KIND_LABEL[m.kind]}
              {m.cost !== undefined && (
                <span className="text-destructive"> · {formatPeso(m.cost)} lost</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {m.userName} - {format(new Date(m.at), "MMM d, yyyy h:mm a")}
            </p>
            {m.reason && <p className="pt-1 text-sm break-words">{m.reason}</p>}
          </div>
          <div className="shrink-0 text-right">
            <p
              className={cn(
                "text-lg font-semibold tabular-nums",
                m.change > 0 && "text-primary",
                m.change < 0 && "text-destructive",
                m.change === 0 && "text-muted-foreground",
              )}
            >
              {m.change > 0 ? "+" : m.change < 0 ? "\u2212" : ""}
              {formatQty(Math.abs(m.change))}
            </p>
            <p className="text-xs text-muted-foreground">
              Balance {formatQty(m.balanceAfter)} {item.unit}
            </p>
          </div>
        </div>
      ))}
      {status === "CanLoadMore" && (
        <Button variant="secondary" className="w-full" onClick={() => loadMore(20)}>
          Load more
        </Button>
      )}
    </div>
  );
}

export default function HistorySheet({
  item,
  onClose,
}: {
  item: InventoryItem | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl tracking-wide">
            {item?.name ?? "History"}
          </SheetTitle>
          <SheetDescription>Every stock change, newest first.</SheetDescription>
        </SheetHeader>
        {item && <HistoryList item={item} />}
      </SheetContent>
    </Sheet>
  );
}
