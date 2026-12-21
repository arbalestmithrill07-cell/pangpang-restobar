import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "convex/react";
import { Navigate } from "react-router-dom";
import { Boxes, Leaf, Plus, Search } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import PageHeader from "@/components/page-header.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import InventoryItemRow from "./_components/inventory-item-row.tsx";
import InventoryItemDialog from "./_components/inventory-item-dialog.tsx";
import StockDialog from "./_components/stock-dialog.tsx";
import HistorySheet from "./_components/history-sheet.tsx";
import SpoilagePanel from "./_components/spoilage-panel.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { isLow } from "./_lib/types.ts";
import { buildInventoryReport } from "./_lib/report.ts";
import PdfButton from "@/components/pdf-button.tsx";
import { format } from "date-fns";
import type { InventoryItem, StockKind } from "./_lib/types.ts";

type Filter = "all" | "low";

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {children}
    </button>
  );
}

export default function InventoryPage() {
  const { isAdmin } = useCurrentUser();
  // Inventory is admin-only; the server also blocks staff
  if (!isAdmin) return <Navigate to="/" replace />;
  return <InventoryContent />;
}

function InventoryContent() {
  const isAdmin = true;
  const items = useQuery(api.inventory.items.list);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"stock" | "spoilage">("stock");
  const [stock, setStock] = useState<{ item: InventoryItem | null; kind: StockKind }>({
    item: null,
    kind: "in",
  });
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [itemDialog, setItemDialog] = useState<{ open: boolean; item: InventoryItem | null }>({
    open: false,
    item: null,
  });

  const lowCount = useMemo(() => (items ?? []).filter(isLow).length, [items]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (items ?? []).filter(
      (i) => (filter === "all" || isLow(i)) && (!term || i.name.toLowerCase().includes(term)),
    );
  }, [items, search, filter]);

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader
        title="Inventory"
        description="Track ingredients and supplies. Log what comes in, goes out, or spoils."
        actions={
          view === "stock" ? (
            <div className="flex gap-2">
              {items && items.length > 0 && (
                <PdfButton
                  label={filter === "low" ? "Low stock PDF" : "PDF"}
                  build={() => buildInventoryReport(items, filter === "low")}
                  filename={`inventory-${format(new Date(), "yyyy-MM-dd")}.pdf`}
                />
              )}
              {isAdmin && (
                <Button onClick={() => setItemDialog({ open: true, item: null })}>
                  <Plus /> Add item
                </Button>
              )}
            </div>
          ) : null
        }
      />

      <Tabs value={view} onValueChange={(v) => setView(v === "spoilage" ? "spoilage" : "stock")} className="pb-4">
        <TabsList>
          <TabsTrigger value="stock" className="cursor-pointer">
            <Boxes /> Stock
          </TabsTrigger>
          <TabsTrigger value="spoilage" className="cursor-pointer">
            <Leaf /> Spoilage
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {view === "spoilage" ? (
        <SpoilagePanel />
      ) : items === undefined ? (
        <div className="space-y-3">
          <Skeleton className="h-11 w-full" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Boxes /></EmptyMedia>
            <EmptyTitle>No inventory yet</EmptyTitle>
            <EmptyDescription>
              {isAdmin ? "Add your first ingredient or supply to start tracking." : "Ask an admin to add inventory items."}
            </EmptyDescription>
          </EmptyHeader>
          {isAdmin && (
            <EmptyContent>
              <Button size="sm" onClick={() => setItemDialog({ open: true, item: null })}>
                Add item
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inventory"
              className="h-11 pl-9"
            />
          </div>
          <div className="flex gap-2">
            <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
              All
            </FilterChip>
            <FilterChip active={filter === "low"} onClick={() => setFilter("low")}>
              Low stock ({lowCount})
            </FilterChip>
          </div>

          {visible.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Search /></EmptyMedia>
                <EmptyTitle>No matches</EmptyTitle>
                <EmptyDescription>
                  {filter === "low" ? "Nothing is running low right now." : "Try another name."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {visible.map((item) => (
                <InventoryItemRow
                  key={item._id}
                  item={item}
                  isAdmin={isAdmin}
                  onStock={(i, kind) => setStock({ item: i, kind })}
                  onHistory={setHistoryItem}
                  onEdit={(i) => setItemDialog({ open: true, item: i })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <StockDialog
        item={stock.item}
        kind={stock.kind}
        onClose={() => setStock((s) => ({ ...s, item: null }))}
      />
      <HistorySheet item={historyItem} onClose={() => setHistoryItem(null)} />
      {isAdmin && (
        <InventoryItemDialog
          open={itemDialog.open}
          onOpenChange={(open) => setItemDialog((s) => ({ ...s, open }))}
          item={itemDialog.item}
        />
      )}
    </div>
  );
}
