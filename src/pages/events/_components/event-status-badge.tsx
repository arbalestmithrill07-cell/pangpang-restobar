import { cn } from "@/lib/utils.ts";

type Status = "upcoming" | "ongoing" | "completed" | "cancelled";

const STYLES: Record<Status, string> = {
  upcoming: "bg-secondary/15 text-secondary dark:text-chart-2",
  ongoing: "bg-primary text-primary-foreground",
  completed: "bg-chart-3/15 text-chart-3",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export default function EventStatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase", STYLES[status])}>
      {status === "ongoing" ? "Live" : status}
    </span>
  );
}
