import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { cn } from "@/lib/utils.ts";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { warnLowStock } from "../_lib/stock-warning.ts";

const ALL = "all";

/** Tap a price to add one of that dish/size to the bill. */
export default function MenuPicker({ orderId }: { orderId: Id<"orders"> }) {
  const menu = useQuery(api.menu.items.getMenu);
  const addItem = useMutation(api.orders.orders.addItem);
  const [active, setActive] = useState(ALL);
  const [search, setSearch] = useState("");

  const items = useMemo(() => {
    if (!menu) return [];
    const term = search.trim().toLowerCase();
    return menu
      .filter((c) => term || active === ALL || c._id === active)
      .flatMap((c) => c.items.filter((i) => i.isAvailable))
      .filter((i) => !term || i.name.toLowerCase().includes(term));
  }, [menu, active, search]);

  const add = async (menuItemId: Id<"menuItems">, name: string, variantLabel: string) => {
    try {
      const result = await addItem({ orderId, menuItemId, variantLabel, quantity: 1 });
      toast.success(`Added ${name}${variantLabel ? ` (${variantLabel})` : ""}`, { duration: 1200 });
      warnLowStock(result);
    } catch (e) {
      toast.error(errorMessage(e, "Could not add item"));
    }
  };

  if (menu === undefined) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-11 w-full" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search the menu"
          className="h-11 pl-9"
        />
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {[{ _id: ALL, name: "All" }, ...menu].map((c) => (
          <button
            key={c._id}
            type="button"
            onClick={() => {
              setActive(c._id);
              setSearch("");
            }}
            className={cn(
              "shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              active === c._id && !search
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {c.name}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No dishes match.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item._id} className="rounded-xl border bg-card p-3">
              <p className="text-sm leading-snug font-semibold">{item.name}</p>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {item.variants.map((v) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => add(item._id, item.name, v.label)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary/12 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground active:scale-95"
                  >
                    <Plus className="size-3" />
                    {v.label && <span className="font-medium">{v.label}</span>}
                    {formatPeso(v.price)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
