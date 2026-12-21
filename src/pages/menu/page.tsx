import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { FolderPlus, Pencil, Plus, Search, UtensilsCrossed } from "lucide-react";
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
import ItemDialog from "./_components/item-dialog.tsx";
import CategoryDialog from "./_components/category-dialog.tsx";
import MenuItemRow from "./_components/menu-item-row.tsx";
import type { MenuCategory, MenuItem } from "./_lib/types.ts";

const ALL = "all";

function MenuSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-24 w-full" />
      ))}
    </div>
  );
}

function CategoryChips({
  categories,
  active,
  onPick,
}: {
  categories: MenuCategory[];
  active: string;
  onPick: (id: string) => void;
}) {
  const chip = (id: string, label: string, count: number) => (
    <button
      key={id}
      type="button"
      onClick={() => onPick(id)}
      className={cn(
        "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active === id
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {label} <span className="opacity-60">{count}</span>
    </button>
  );
  const total = categories.reduce((n, c) => n + c.items.length, 0);
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
      {chip(ALL, "All", total)}
      {categories.map((c) => chip(c._id, c.name, c.items.length))}
    </div>
  );
}

export default function MenuPage() {
  const { isAdmin } = useCurrentUser();
  const menu = useQuery(api.menu.items.getMenu);
  const [active, setActive] = useState(ALL);
  const [search, setSearch] = useState("");
  const [itemDialog, setItemDialog] = useState<{ open: boolean; item: MenuItem | null }>({
    open: false,
    item: null,
  });
  const [categoryDialog, setCategoryDialog] = useState<{
    open: boolean;
    category: MenuCategory | null;
  }>({ open: false, category: null });

  const sections = useMemo(() => {
    if (!menu) return [];
    const term = search.trim().toLowerCase();
    return menu
      .filter((c) => active === ALL || c._id === active)
      .map((c) => ({
        ...c,
        items: term
          ? c.items.filter(
              (i) =>
                i.name.toLowerCase().includes(term) ||
                i.variants.some((v) => v.label.toLowerCase().includes(term)),
            )
          : c.items,
      }))
      .filter((c) => !term || c.items.length > 0);
  }, [menu, active, search]);

  const activeCategory = menu?.find((c) => c._id === active) ?? null;
  const defaultCategoryId = activeCategory?._id ?? menu?.[0]?._id ?? "";

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader
        title="Menu & Pricing"
        description={isAdmin ? "Add dishes, update prices, and hide items that are sold out." : "Current dishes, drinks, and prices."}
        actions={
          isAdmin && menu ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setCategoryDialog({ open: true, category: null })}>
                <FolderPlus /> Category
              </Button>
              <Button disabled={menu.length === 0} onClick={() => setItemDialog({ open: true, item: null })}>
                <Plus /> Add item
              </Button>
            </div>
          ) : null
        }
      />

      {menu === undefined ? (
        <MenuSkeleton />
      ) : menu.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><UtensilsCrossed /></EmptyMedia>
            <EmptyTitle>No menu yet</EmptyTitle>
            <EmptyDescription>
              {isAdmin ? "Start by adding a category like Appetizers." : "Ask an admin to set up the menu."}
            </EmptyDescription>
          </EmptyHeader>
          {isAdmin && (
            <EmptyContent>
              <Button size="sm" onClick={() => setCategoryDialog({ open: true, category: null })}>
                Add category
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
              placeholder="Search dishes and drinks"
              className="h-11 pl-9"
            />
          </div>
          <CategoryChips categories={menu} active={active} onPick={setActive} />

          {sections.length === 0 || sections.every((s) => s.items.length === 0 && search) ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Search /></EmptyMedia>
                <EmptyTitle>No matches</EmptyTitle>
                <EmptyDescription>Try another name or pick a different category.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            sections.map((section) => (
              <section key={section._id} className="space-y-3 pt-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-2xl tracking-wide text-secondary dark:text-chart-2">
                    {section.name}
                  </h2>
                  {isAdmin && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label={`Edit ${section.name}`}
                      onClick={() =>
                        setCategoryDialog({
                          open: true,
                          category: menu.find((c) => c._id === section._id) ?? null,
                        })
                      }
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  )}
                  <div className="h-px flex-1 bg-border" />
                </div>
                {section.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No items in this category yet.</p>
                ) : (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {section.items.map((item) => (
                      <MenuItemRow
                        key={item._id}
                        item={item}
                        isAdmin={isAdmin}
                        onEdit={(i) => setItemDialog({ open: true, item: i })}
                      />
                    ))}
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      )}

      {isAdmin && menu && (
        <>
          <ItemDialog
            open={itemDialog.open}
            onOpenChange={(open) => setItemDialog((s) => ({ ...s, open }))}
            item={itemDialog.item}
            categories={menu}
            defaultCategoryId={defaultCategoryId}
          />
          <CategoryDialog
            open={categoryDialog.open}
            onOpenChange={(open) => setCategoryDialog((s) => ({ ...s, open }))}
            category={categoryDialog.category}
            onCreated={setActive}
          />
        </>
      )}
    </div>
  );
}
