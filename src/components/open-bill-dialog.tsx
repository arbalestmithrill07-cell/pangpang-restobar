import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errors.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";

/**
 * Asks for guest count (and optionally a tab name) before opening a bill.
 * Shared by dine-in tables and event-area tabs.
 */
export default function OpenBillDialog({
  open,
  onOpenChange,
  title,
  askLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  askLabel?: boolean;
  onConfirm: (input: { guests: number; label: string }) => Promise<void>;
}) {
  const [guests, setGuests] = useState(2);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const valid = guests >= 1 && guests <= 500 && (!askLabel || label.trim().length > 0);

  const submit = async () => {
    setSaving(true);
    try {
      await onConfirm({ guests, label: label.trim() });
      onOpenChange(false);
      setLabel("");
    } catch (e) {
      toast.error(errorMessage(e, "Could not open the bill"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">{title}</DialogTitle>
          <DialogDescription>How many guests?</DialogDescription>
        </DialogHeader>
        {askLabel && (
          <div className="space-y-1.5">
            <Label htmlFor="tab-label">Tab name</Label>
            <Input id="tab-label" placeholder="Bar tab, Table A" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
        )}
        <div className="flex items-center justify-center gap-4 py-2">
          <Button size="icon" variant="secondary" aria-label="Fewer guests" onClick={() => setGuests((g) => Math.max(1, g - 1))}>
            <Minus />
          </Button>
          <Input
            inputMode="numeric"
            aria-label="Guests"
            className="h-14 w-24 text-center font-display text-3xl"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value.replace(/\D/g, "")) || 0)}
          />
          <Button size="icon" variant="secondary" aria-label="More guests" onClick={() => setGuests((g) => Math.min(500, g + 1))}>
            <Plus />
          </Button>
        </div>
        <DialogFooter>
          <Button size="lg" className="w-full" disabled={!valid || saving} onClick={submit}>
            Open bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
