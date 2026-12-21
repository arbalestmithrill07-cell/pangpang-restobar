import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict, parseISO } from "date-fns";
import { ArrowLeft, CalendarHeart, Pencil, Plus, Receipt, Trash2, Users, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { errorMessage } from "@/lib/errors.ts";
import { formatPeso } from "@/lib/money.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import OpenBillDialog from "@/components/open-bill-dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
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
import EventDialog from "../_components/event-dialog.tsx";
import EventStatusBadge from "../_components/event-status-badge.tsx";
import { PAYMENT_LABELS } from "../../orders/_lib/types.ts";
import { buildEventSummary } from "../_lib/report.ts";
import { slug } from "@/lib/pdf/core.ts";
import PdfButton from "@/components/pdf-button.tsx";
import { eventSetupLabel } from "../_lib/labels.ts";

type Status = "upcoming" | "ongoing" | "completed" | "cancelled";
const STATUSES: { value: Status; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Live" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function EventMonitorPage() {
  const { eventId = "" } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useCurrentUser();
  const data = useQuery(api.events.events.getMonitor, { eventId });
  const openTab = useMutation(api.events.events.openTab);
  const openMainBill = useMutation(api.events.events.openMainBill);
  const setStatus = useMutation(api.events.events.setStatus);
  const removeEvent = useMutation(api.events.events.remove);
  const [tabOpen, setTabOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  if (data === undefined) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (data === null) {
    return (
      <Empty className="py-20">
        <EmptyHeader>
          <EmptyMedia variant="icon"><CalendarHeart /></EmptyMedia>
          <EmptyTitle>Event not found</EmptyTitle>
        </EmptyHeader>
        <EmptyContent><Button size="sm" onClick={() => navigate("/events")}>Back to events</Button></EmptyContent>
      </Empty>
    );
  }

  const { event, mainBill } = data;
  const closed = event.status === "completed" || event.status === "cancelled";
  const byOrder = event.billing === "order";
  const grand = event.packageTotal + data.paidSales;

  const goToMainBill = async () => {
    try {
      const orderId = await openMainBill({ eventId: event._id });
      navigate(`/orders/${orderId}`);
    } catch (e) {
      toast.error(errorMessage(e, "Could not open the event bill"));
    }
  };

  const changeStatus = async (status: Status) => {
    try {
      await setStatus({ eventId: event._id, status });
      toast.success("Status updated");
    } catch (e) {
      toast.error(errorMessage(e, "Could not update status"));
    }
  };
  const handleDelete = async () => {
    try {
      await removeEvent({ eventId: event._id });
      toast.success("Event deleted");
      navigate("/events");
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete event"));
    }
  };

  const stats = byOrder ? [
    { label: "Billing", value: "By order", sub: `${event.pax} pax` },
    { label: "Event bill", value: formatPeso(mainBill?.total ?? 0), sub: mainBill ? (mainBill.status === "paid" ? "Paid" : `${mainBill.itemCount} items · open`) : "Not started" },
    { label: "Paid sales", value: formatPeso(data.paidSales), sub: `${data.paidCount} paid bill${data.paidCount === 1 ? "" : "s"}` },
    { label: "Discounts", value: `-${formatPeso(data.discounts)}`, sub: "On paid bills" },
    { label: "Still to collect", value: formatPeso(data.openSales), sub: `Total ${formatPeso(data.paidSales + data.openSales)}` },
  ] : [
    { label: "Package value", value: formatPeso(event.packageTotal), sub: `${event.pax} pax × ${formatPeso(event.pricePerPax)}` },
    { label: "Downpayment", value: `-${formatPeso(event.downpayment)}`, sub: event.downpayment ? "Paid in advance" : "None recorded" },
    { label: "Event area sales", value: formatPeso(data.paidSales), sub: `${data.paidCount} paid bill${data.paidCount === 1 ? "" : "s"}` },
    { label: "Open tabs", value: formatPeso(data.openSales), sub: `${data.openTabs.length} running` },
    { label: "Balance due", value: formatPeso(event.balanceDue), sub: `Package + sales ${formatPeso(grand)}` },
  ];

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <div className="flex flex-wrap items-start gap-3 pb-6">
        <Button size="icon" variant="ghost" aria-label="Back" onClick={() => navigate("/events")}><ArrowLeft /></Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl tracking-wide text-balance">{event.name}</h1>
            <EventStatusBadge status={event.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {format(parseISO(event.eventDate), "EEEE, MMMM d, yyyy")} · {event.clientName} · {eventSetupLabel(event)}
          </p>
          {event.notes && <p className="pt-1 text-sm">{event.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <PdfButton
            label="Summary"
            build={() => buildEventSummary(data)}
            filename={`event-${slug(event.name)}-${event.eventDate}.pdf`}
          />
          {isAdmin && (
            <>
              <Select value={event.status} onValueChange={(v) => changeStatus(v as Status)}>
                <SelectTrigger className="w-36 cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button size="icon" variant="secondary" aria-label="Edit event" onClick={() => setEditOpen(true)}><Pencil /></Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label="Delete event" className="text-destructive hover:text-destructive"><Trash2 /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this event?</AlertDialogTitle>
                    <AlertDialogDescription>Events with sales can't be deleted. Set them to Cancelled instead.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className="bg-destructive text-white hover:bg-destructive/90">Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
          {!closed && <Button onClick={() => setTabOpen(true)}><Plus /> New tab</Button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map((s, i) => (
          <div key={s.label} className={i === stats.length - 1 ? "col-span-2 rounded-2xl bg-primary p-4 text-primary-foreground lg:col-span-1" : "rounded-2xl border bg-card p-4"}>
            <p className="text-xs opacity-80">{s.label}</p>
            <p className="truncate font-display text-2xl tabular-nums md:text-3xl">{s.value}</p>
            <p className="truncate text-xs opacity-70">{s.sub}</p>
          </div>
        ))}
      </div>

      {byOrder && (mainBill || !closed) && (
        <button
          type="button"
          onClick={goToMainBill}
          className="mt-6 flex w-full cursor-pointer items-center gap-4 rounded-2xl border-2 border-primary bg-primary/10 p-5 text-left transition-shadow hover:shadow-lg"
        >
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <UtensilsCrossed className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl tracking-wide">Event order</p>
            <p className="truncate text-sm text-muted-foreground">
              {mainBill
                ? mainBill.status === "paid" ? "Paid · tap to view the bill" : `${mainBill.itemCount} items · tap to open the menu and bill`
                : "Tap to start ordering from the menu"}
            </p>
          </div>
          <p className="font-display text-3xl text-primary tabular-nums">{formatPeso(mainBill?.total ?? 0)}</p>
        </button>
      )}

      <div className={data.recentPaid ? "grid gap-6 pt-6 lg:grid-cols-2" : "grid gap-6 pt-6"}>
        <section className="space-y-3">
          <h2 className="font-display text-2xl tracking-wide text-secondary dark:text-chart-2">Open tabs</h2>
          {data.openTabs.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {closed ? "This event is closed." : "Open a tab for bar drinks or add-on orders in the event area."}
            </p>
          ) : (
            data.openTabs.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => navigate(`/orders/${t._id}`)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-primary bg-primary/10 p-4 text-left transition-shadow hover:shadow-lg"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.label}</p>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="size-3" /> {t.guests} · {t.itemCount} items · {formatDistanceToNowStrict(new Date(t.openedAt))}
                  </p>
                </div>
                <p className="font-display text-2xl text-primary tabular-nums">{formatPeso(t.total)}</p>
              </button>
            ))
          )}
        </section>

        {data.recentPaid && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl tracking-wide text-secondary dark:text-chart-2">Paid bills</h2>
          {data.recentPaid.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">No paid bills yet.</p>
          ) : (
            <div className="divide-y rounded-2xl border bg-card">
              {data.recentPaid.map((o) => (
                <button
                  key={o._id}
                  type="button"
                  onClick={() => navigate(`/orders/${o._id}`)}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted/50"
                >
                  <Receipt className="size-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{o.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(o.closedAt), "h:mm a")}{o.method && ` · ${PAYMENT_LABELS[o.method]}`}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatPeso(o.total)}</p>
                </button>
              ))}
            </div>
          )}
        </section>
        )}
      </div>

      <OpenBillDialog
        open={tabOpen}
        onOpenChange={setTabOpen}
        title="New event tab"
        askLabel
        onConfirm={async ({ guests, label }) => {
          const orderId = await openTab({ eventId: event._id, label, guests });
          navigate(`/orders/${orderId}`);
        }}
      />
      {isAdmin && <EventDialog open={editOpen} onOpenChange={setEditOpen} event={event} />}
    </div>
  );
}
