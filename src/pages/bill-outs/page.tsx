import { Navigate, useNavigate } from "react-router-dom";
import { usePaginatedQuery } from "convex/react";
import { format, isToday } from "date-fns";
import { CalendarHeart, Armchair, ReceiptText } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { formatPeso } from "@/lib/money.ts";
import { useCurrentUser } from "@/hooks/use-current-user.ts";
import PageHeader from "@/components/page-header.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { PAYMENT_LABELS } from "../orders/_lib/types.ts";

const PAGE_SIZE = 50;

function BillOutLog() {
  const navigate = useNavigate();
  const { results, status, loadMore } = usePaginatedQuery(api.orders.billOuts.list, {}, { initialNumItems: PAGE_SIZE });

  if (status === "LoadingFirstPage") {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }
  if (status === "Exhausted" && results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><ReceiptText /></EmptyMedia>
          <EmptyTitle>No bill-outs yet</EmptyTitle>
          <EmptyDescription>Paid bills from tables and events will show up here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const todayBills = results.filter((o) => isToday(new Date(o.closedAt)));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-secondary p-4 text-secondary-foreground">
          <p className="text-xs opacity-80">Bill-outs today</p>
          <p className="font-display text-2xl">{todayBills.length}{status === "CanLoadMore" && todayBills.length === results.length ? "+" : ""}</p>
        </div>
        <div className="rounded-2xl bg-primary p-4 text-primary-foreground">
          <p className="text-xs opacity-80">Collected today</p>
          <p className="truncate font-display text-2xl tabular-nums">{formatPeso(todayBills.reduce((s, o) => s + o.total, 0))}</p>
        </div>
      </div>

      <div className="divide-y rounded-2xl border bg-card">
        {results.map((o) => (
          <button
            key={o._id}
            type="button"
            onClick={() => navigate(`/orders/${o._id}`)}
            className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-muted/50"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              {o.kind === "event" ? <CalendarHeart className="size-4" /> : <Armchair className="size-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-medium">{o.label}</p>
                {o.method && <Badge variant="secondary">{PAYMENT_LABELS[o.method]}</Badge>}
                {o.discountAmount > 0 && <Badge variant="outline">-{formatPeso(o.discountAmount)}</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                {format(new Date(o.closedAt), "MMM d, h:mm a")} · Billed out by {o.closedByName} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                {o.reference && ` · Ref ${o.reference}`}
              </p>
            </div>
            <p className="font-semibold tabular-nums">{formatPeso(o.total)}</p>
          </button>
        ))}
      </div>

      {status !== "Exhausted" && (
        <div className="flex justify-center">
          <Button variant="secondary" disabled={status === "LoadingMore"} onClick={() => loadMore(PAGE_SIZE)}>
            {status === "LoadingMore" && <Spinner />} Load more
          </Button>
        </div>
      )}
    </div>
  );
}

export default function BillOutsPage() {
  const { isAdmin } = useCurrentUser();
  if (!isAdmin) return <Navigate to="/" replace />;
  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader title="Bill-out log" description="Every paid bill, who billed it out, and how it was paid." />
      <BillOutLog />
    </div>
  );
}
