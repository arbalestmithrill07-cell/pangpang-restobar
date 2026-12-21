import { cn } from "@/lib/utils.ts";
import { RANGE_OPTIONS, type RangeKey } from "@/lib/date-ranges.ts";

/** Horizontal, scrollable row of date-range presets. */
export default function RangeChips({
  value,
  onChange,
}: {
  value: RangeKey;
  onChange: (key: RangeKey) => void;
}) {
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
      {RANGE_OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={cn(
            "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
            value === o.key
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-card hover:bg-accent hover:text-accent-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
