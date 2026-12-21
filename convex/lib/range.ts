const MAX_RANGE_DAYS = 62;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Returns an error message, or null when the range is valid. */
export function validateRange(start: string, end: string): string | null {
  const s = Date.parse(start);
  const e = Date.parse(end);
  if (Number.isNaN(s) || Number.isNaN(e)) return "Invalid date range";
  if (s >= e) return "Start must be before end";
  if (e - s > MAX_RANGE_DAYS * DAY_MS) return `Range cannot exceed ${MAX_RANGE_DAYS} days`;
  return null;
}
