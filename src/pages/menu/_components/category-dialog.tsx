import { useState } from "react";
import { useMutation } from "convex/react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import type { MenuCategory } from "../_lib/types.ts";

/** Add a new category, or rename/delete an existing one. */
export default function CategoryDialog({
  open,
  onOpenChange,
  category,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: MenuCategory | null;
  onCreated?: (id: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        {/* Keyed so the input resets for each category */}
        <CategoryForm
          key={category?._id ?? "new"}
          category={category}
          onDone={() => onOpenChange(false)}
          onCreated={onCreated}
        />
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({
  category,
  onDone,
  onCreated,
}: {
  category: MenuCategory | null;
  onDone: () => void;
  onCreated?: (id: string) => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [busy, setBusy] = useState(false);
  const create = useMutation(api.menu.items.createCategory);
  const rename = useMutation(api.menu.items.renameCategory);
  const remove = useMutation(api.menu.items.deleteCategory);

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await fn();
      onDone();
    } catch (e) {
      toast.error(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      if (category) {
        await rename({ categoryId: category._id, name });
        toast.success("Category renamed");
      } else {
        const id = await create({ name });
        toast.success("Category added");
        onCreated?.(id);
      }
    }, "Could not save category");

  const canDelete = category !== null && category.items.length === 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle className="font-display text-2xl tracking-wide">
          {category ? "Edit category" : "New category"}
        </DialogTitle>
        {category && !canDelete && (
          <DialogDescription>Empty a category to be able to delete it.</DialogDescription>
        )}
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="category-name">Name</Label>
        <Input
          id="category-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Desserts"
          autoFocus
        />
      </div>
      <DialogFooter className="gap-2 sm:justify-between">
        {canDelete ? (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await remove({ categoryId: category._id });
                toast.success("Category deleted");
              }, "Could not delete category")
            }
          >
            <Trash2 /> Delete
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={busy || !name.trim()}>
          {category ? "Save" : "Add category"}
        </Button>
      </DialogFooter>
    </form>
  );
}
