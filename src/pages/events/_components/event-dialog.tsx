import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";
import { cn } from "@/lib/utils.ts";
import { BILLING_LABELS, ROOM_LABELS } from "../_lib/labels.ts";
import { errorMessage } from "@/lib/errors.ts";
import { centavosToPesos, formatPeso, pesosToCentavos } from "@/lib/money.ts";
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

export type EventDoc = FunctionReturnType<typeof api.events.events.list>[number];

// Packages from the Pang Pang event menu
const PACKAGES = [
  { name: "Premium Package", price: 899 },
  { name: "Package 1", price: 700 },
  { name: "Package 2", price: 700 },
];

const ROOMS = [
  { value: "none", label: "Main area" },
  { value: "vip_room_1", label: ROOM_LABELS.vip_room_1 },
  { value: "vip_room_2", label: ROOM_LABELS.vip_room_2 },
] as const;

const schema = z.object({
  room: z.enum(["none", "vip_room_1", "vip_room_2"]),
  billing: z.enum(["package", "order"]),
  name: z.string().trim().min(1, "Enter an event name").max(80),
  clientName: z.string().trim().min(1, "Enter the client's name").max(80),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  pax: z.string().regex(/^\d+$/, "Enter a number").refine((s) => Number(s) >= 1 && Number(s) <= 5000, "1 to 5000"),
  packageName: z.string().trim().min(1, "Pick or type a package").max(80),
  pricePerPax: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter a price like 899"),
  downpayment: z.string().regex(/^(\d+(\.\d{1,2})?)?$/, "Enter an amount like 5000"),
  notes: z.string().max(300),
}).refine((v) => v.billing === "order" || Number(v.downpayment || 0) <= Number(v.pax) * Number(v.pricePerPax), {
  message: "Can't be more than the package total",
  path: ["downpayment"],
});
type Values = z.infer<typeof schema>;

function defaults(event: EventDoc | null): Values {
  if (!event) {
    return { room: "none", billing: "package", name: "", clientName: "", eventDate: "", pax: "60", packageName: PACKAGES[0].name, pricePerPax: String(PACKAGES[0].price), downpayment: "", notes: "" };
  }
  const isOrder = event.billing === "order";
  return {
    room: event.room ?? "none",
    billing: event.billing,
    name: event.name,
    clientName: event.clientName,
    eventDate: event.eventDate,
    pax: String(event.pax),
    // Switching an order event back to package starts from the default package
    packageName: isOrder ? PACKAGES[0].name : event.packageName,
    pricePerPax: String(isOrder ? PACKAGES[0].price : centavosToPesos(event.pricePerPax)),
    downpayment: event.downpayment ? String(centavosToPesos(event.downpayment)) : "",
    notes: event.notes ?? "",
  };
}

function ChoiceRow<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: readonly { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "cursor-pointer rounded-xl border px-3 py-2 text-left text-sm transition-colors",
              value === o.value ? "border-primary bg-primary/10" : "bg-card hover:bg-accent",
            )}
          >
            <span className="block font-semibold">{o.label}</span>
            {o.hint && <span className="text-xs text-muted-foreground">{o.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function EventDialog({ open, onOpenChange, event }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  event: EventDoc | null;
}) {
  const create = useMutation(api.events.events.create);
  const update = useMutation(api.events.events.update);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults(event) });

  useEffect(() => {
    if (open) form.reset(defaults(event));
  }, [open, event, form]);

  const pax = Number(form.watch("pax")) || 0;
  const price = Number(form.watch("pricePerPax")) || 0;
  const pkg = form.watch("packageName");
  const billing = form.watch("billing");
  const room = form.watch("room");
  const total = pesosToCentavos(pax * price);
  const down = pesosToCentavos(Number(form.watch("downpayment")) || 0);

  const onSubmit = async (v: Values) => {
    const payload = {
      name: v.name,
      clientName: v.clientName,
      eventDate: v.eventDate,
      pax: Number(v.pax),
      packageName: v.packageName,
      pricePerPax: pesosToCentavos(Number(v.pricePerPax)),
      downpayment: pesosToCentavos(Number(v.downpayment || 0)),
      notes: v.notes || undefined,
      room: v.room === "none" ? undefined : v.room,
      billing: v.billing,
    };
    try {
      if (event) await update({ eventId: event._id, ...payload });
      else await create(payload);
      toast.success(event ? "Event updated" : "Event created");
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save event"));
    }
  };

  const text = (name: "name" | "clientName", label: string, placeholder: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl><Input placeholder={placeholder} {...field} /></FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">{event ? "Edit event" : "New event"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <ChoiceRow
              label="Room"
              options={ROOMS}
              value={room}
              onChange={(r) => form.setValue("room", r, { shouldValidate: true })}
            />
            <ChoiceRow
              label="Billing"
              options={[
                { value: "package", label: BILLING_LABELS.package, hint: "Fixed price per pax" },
                { value: "order", label: BILLING_LABELS.order, hint: "Charge menu items on the bill" },
              ] as const}
              value={billing}
              onChange={(b) => form.setValue("billing", b, { shouldValidate: true })}
            />
            {text("name", "Event", "Santos Wedding Reception")}
            {text("clientName", "Client", "Maria Santos")}
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="eventDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pax"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pax</FormLabel>
                    <FormControl><Input inputMode="numeric" placeholder="60" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {billing === "package" && (
              <>
            <div className="space-y-2">
              <p className="text-sm font-medium">Package</p>
              <div className="flex flex-wrap gap-2">
                {PACKAGES.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      form.setValue("packageName", p.name, { shouldValidate: true });
                      form.setValue("pricePerPax", String(p.price), { shouldValidate: true });
                    }}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                      pkg === p.name ? "border-primary bg-primary/10" : "bg-card hover:bg-accent",
                    )}
                  >
                    <span className="block font-semibold">{p.name}</span>
                    <span className="text-xs text-muted-foreground">₱{p.price}/pax</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-[1fr_8rem] gap-3">
              <FormField
                control={form.control}
                name="packageName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Package name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pricePerPax"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>₱ per pax</FormLabel>
                    <FormControl><Input inputMode="decimal" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="downpayment"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Downpayment received (₱)</FormLabel>
                  <FormControl><Input inputMode="decimal" placeholder="0" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
              </>
            )}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="Theme, setup time, special requests" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {billing === "order" ? (
              <p className="rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
                Open the event to add menu items to its bill. The total comes from what is ordered.
              </p>
            ) : (
              <>
            <div className="space-y-1 rounded-xl bg-accent px-4 py-3 text-accent-foreground">
              <div className="flex items-center justify-between text-sm">
                <span>Package total</span>
                <span className="tabular-nums">{formatPeso(total)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Less downpayment</span>
                <span className="tabular-nums">-{formatPeso(down)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-accent-foreground/20 pt-1">
                <span className="text-sm font-medium">Balance due</span>
                <span className="font-display text-2xl">{formatPeso(Math.max(0, total - down))}</span>
              </div>
            </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>{event ? "Save" : "Create event"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
