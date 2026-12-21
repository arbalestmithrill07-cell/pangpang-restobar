import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { format } from "date-fns";
import { Leaf } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";
import { formatPeso } from "@/lib/money.ts";
import { getRange, rangeLabel, rangeOptionLabel, type DateRange, type RangeKey } from "@/lib/date-ranges.ts";
import { pdfPeso } from "@/lib/pdf/core.ts";
import { RIGHT, addStats, addTable, finishReport, startReport } from "@/lib/pdf/report.ts";
import RangeChips from "@/components/range-chips.tsx";
import PdfButton from "@/components/pdf-button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { formatQty } from "../_lib/types.ts";

type Spoilage = FunctionReturnType<typeof api.expenses.expenses.spoilageSummary>;

async function buildSpoilageReport(data: Spoilage, range: DateRange, title: string) {
  const r = await startReport(`Spoilage Report - ${title}`, rangeLabel(range));
  addStats(r, [
    { label: "Entries", value: String(data.count) },
    { label: "Value lost", value: pdfPeso(data.total) },
  ]);
  addTable(r, {
    title: "Most spoiled items",
    head: ["Item", "Quantity", "Value lost"],
    body: data.topSpoiled.map((s) => [s.itemName, `${formatQty(s.quantity)} ${s.unit}`, pdfPeso(s.amount)]),
    columnStyles: { 1: RIGHT, 2: RIGHT },
  });
  addTable(r, {
    title: "Latest entries",
    head: ["Date & time", "Details", "By", "Value lost"],
    body: data.recent.map((e) => [
      format(new Date(e.spentAt), "MMM d, h:mm a"),
      e.description,
      e.recordedByName,
      pdfPeso(e.amount),
    ]),
    columnStyles: { 3: RIGHT },
  });
  return finishReport(r);
}

export default function SpoilagePanel() {
  const [rangeKey, setRangeKey] = useState<RangeKey>("thisMonth");
  const range = useMemo(() => getRange(rangeKey, new Date()), [rangeKey]);
  const data = useQuery(api.expenses.expenses.spoilageSummary, {
    start: range.start.toISOString(),
    end: range.end.toISOString(),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <RangeChips value={rangeKey} onChange={setRangeKey} />
        {data && data.count > 0 && (
          <PdfButton
            label="Spoilage PDF"
            build={() => buildSpoilageReport(data, range, rangeOptionLabel(rangeKey))}
            filename={`spoilage-${rangeKey}-${format(range.start, "yyyy-MM-dd")}.pdf`}
          />
        )}
      </div>

      {data === undefined ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : data.count === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Leaf /></EmptyMedia>
            <EmptyTitle>No spoilage in this period</EmptyTitle>
            <EmptyDescription>
              Tap "Spoiled" on an item when stock goes bad. Its value is counted as an expense.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Card className="py-4">
              <CardContent className="px-4">
                <p className="text-xs text-muted-foreground">Value lost · {rangeLabel(range)}</p>
                <p className="truncate font-display text-4xl tracking-wide text-destructive">
                  {formatPeso(data.total)}
                </p>
              </CardContent>
            </Card>
            <Card className="py-4">
              <CardContent className="px-4">
                <p className="text-xs text-muted-foreground">Spoilage entries</p>
                <p className="font-display text-4xl tracking-wide">{data.count}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Most spoiled items</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.topSpoiled.map((s) => (
                  <div key={`${s.itemName}-${s.unit}`} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate font-medium">
                        {s.itemName}{" "}
                        <span className="text-muted-foreground">· {formatQty(s.quantity)} {s.unit}</span>
                      </span>
                      <span className="shrink-0 font-semibold">{formatPeso(s.amount)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-destructive"
                        style={{ width: `${(s.amount / Math.max(1, data.topSpoiled[0].amount)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Latest entries</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {data.recent.map((e) => (
                  <div key={e._id} className="flex items-center justify-between gap-3 border-b py-2.5 last:border-b-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{e.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.spoilage && `${formatQty(e.spoilage.quantity)} ${e.spoilage.unit} · `}
                        {e.recordedByName} · {format(new Date(e.spentAt), "MMM d, h:mm a")}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-destructive">-{formatPeso(e.amount)}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
