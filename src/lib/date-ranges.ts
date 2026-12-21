import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  startOfDay,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns";

export type RangeKey = "today" | "yesterday" | "last7" | "thisMonth" | "lastMonth";

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last7", label: "Last 7 days" },
  { key: "thisMonth", label: "This month" },
  { key: "lastMonth", label: "Last month" },
];

export type DateRange = { start: Date; end: Date };

/** Local-time range; `end` is exclusive. */
export function getRange(key: RangeKey, now: Date): DateRange {
  const today = startOfDay(now);
  switch (key) {
    case "today":
      return { start: today, end: addDays(today, 1) };
    case "yesterday":
      return { start: subDays(today, 1), end: today };
    case "last7":
      return { start: subDays(today, 6), end: addDays(today, 1) };
    case "thisMonth":
      return { start: startOfMonth(today), end: addDays(today, 1) };
    case "lastMonth": {
      const first = startOfMonth(subMonths(today, 1));
      return { start: first, end: addDays(startOfDay(endOfMonth(first)), 1) };
    }
  }
}

export function rangeLabel({ start, end }: DateRange): string {
  const last = subDays(end, 1);
  if (start.getTime() === startOfDay(last).getTime()) return format(start, "EEEE, MMM d, yyyy");
  return `${format(start, "MMM d")} – ${format(last, "MMM d, yyyy")}`;
}

export function rangeOptionLabel(key: RangeKey): string {
  return RANGE_OPTIONS.find((o) => o.key === key)?.label ?? "";
}

export function isSingleDay({ start, end }: DateRange): boolean {
  return addDays(start, 1).getTime() >= end.getTime();
}

export type TimedAmount = { at: string; amount: number };
export type SeriesBucket<K extends string> = { label: string } & Record<K, number>;

/**
 * Sums each series into local-hour buckets (single-day ranges, trimmed to
 * business hours plus any active hour) or local-day buckets.
 */
export function bucketSeries<K extends string>(
  range: DateRange,
  series: Record<K, TimedAmount[]>,
): SeriesBucket<K>[] {
  const keys = Object.keys(series) as K[];
  const empty = () => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

  if (isSingleDay(range)) {
    const hours = Array.from({ length: 24 }, empty);
    const active: number[] = [];
    for (const k of keys) {
      for (const row of series[k]) {
        const h = new Date(row.at).getHours();
        hours[h][k] += row.amount;
        active.push(h);
      }
    }
    const from = Math.min(10, ...active);
    const to = Math.max(22, ...active);
    return hours.flatMap((values, h) =>
      h >= from && h <= to
        ? [{ label: format(new Date(2000, 0, 1, h), "ha"), ...values } as SeriesBucket<K>]
        : [],
    );
  }

  const days = differenceInCalendarDays(range.end, range.start);
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = addDays(range.start, i);
    return { key: format(d, "yyyy-MM-dd"), label: format(d, days > 14 ? "d" : "MMM d"), values: empty() };
  });
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const k of keys) {
    for (const row of series[k]) {
      const i = index.get(format(new Date(row.at), "yyyy-MM-dd"));
      if (i !== undefined) buckets[i].values[k] += row.amount;
    }
  }
  return buckets.map((b) => ({ label: b.label, ...b.values }) as SeriesBucket<K>);
}
