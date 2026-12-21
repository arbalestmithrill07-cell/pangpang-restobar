import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "convex/react";
import { format, parseISO } from "date-fns";
import { CalendarHeart, Plus, Users } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { formatPeso } from "@/lib/money.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import PageHeader from "@/components/page-header.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import EventDialog, { type EventDoc } from "./_components/event-dialog.tsx";
import EventStatusBadge from "./_components/event-status-badge.tsx";
import { buildEventsReport } from "./_lib/report.ts";
import PdfButton from "@/components/pdf-button.tsx";
import { eventSetupLabel } from "./_lib/labels.ts";

function EventCard({ event, onClick }: { event: EventDoc; onClick: () => void }) {
  const date = parseISO(event.eventDate);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-stretch gap-4 rounded-2xl border bg-card p-4 text-left transition-shadow hover:shadow-lg"
    >
      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/12 py-2 text-primary">
        <span className="text-xs font-bold uppercase">{format(date, "MMM")}</span>
        <span className="font-display text-3xl leading-none">{format(date, "d")}</span>
        <span className="text-[10px] opacity-70">{format(date, "EEE")}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold">{event.name}</p>
          <EventStatusBadge status={event.status} />
        </div>
        <p className="truncate text-sm text-muted-foreground">{event.clientName} · {eventSetupLabel(event)}</p>
        <p className="flex items-center gap-3 pt-2 text-sm">
          <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> {event.pax} pax</span>
          {event.billing === "package" && <span className="font-semibold text-primary">{formatPeso(event.packageTotal)}</span>}
          {event.downpayment > 0 && (
            <span className="truncate text-xs text-muted-foreground">Balance {formatPeso(event.balanceDue)}</span>
          )}
        </p>
      </div>
    </button>
  );
}

export default function EventsPage() {
  const navigate = useNavigate();
  const { isAdmin } = useCurrentUser();
  const events = useQuery(api.events.events.list);
  const [dialogOpen, setDialogOpen] = useState(false);

  const today = format(new Date(), "yyyy-MM-dd");
  const active = events?.filter((e) => e.status === "ongoing" || (e.status === "upcoming" && e.eventDate >= today)).reverse() ?? [];
  const past = events?.filter((e) => !active.includes(e)) ?? [];

  const section = (title: string, list: EventDoc[]) =>
    list.length > 0 && (
      <section className="space-y-3">
        <h2 className="font-display text-2xl tracking-wide text-secondary dark:text-chart-2">{title}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((e) => (
            <EventCard key={e._id} event={e} onClick={() => navigate(`/events/${e._id}`)} />
          ))}
        </div>
      </section>
    );

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader
        title="Events"
        description="Book event packages and monitor sales from the event area."
        actions={
          <div className="flex gap-2">
            {events && events.length > 0 && (
              <PdfButton build={() => buildEventsReport(events)} filename={`events-${today}.pdf`} />
            )}
            {isAdmin && <Button onClick={() => setDialogOpen(true)}><Plus /> New event</Button>}
          </div>
        }
      />
      {events === undefined ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      ) : events.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><CalendarHeart /></EmptyMedia>
            <EmptyTitle>No events yet</EmptyTitle>
            <EmptyDescription>{isAdmin ? "Create an event to start tracking its sales." : "Admins can book events here."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-8">
          {section("Live & upcoming", active)}
          {section("Past & cancelled", past)}
        </div>
      )}
      {isAdmin && <EventDialog open={dialogOpen} onOpenChange={setDialogOpen} event={null} />}
    </div>
  );
}
