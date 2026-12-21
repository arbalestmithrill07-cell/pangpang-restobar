import { cn } from "@/lib/utils.ts";

const EVOTRONE_URL = "https://evotrone.com/";

/** Credit line for the agency that built this app. */
export default function BuiltByCredit({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Built by{" "}
      <a
        href={EVOTRONE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="cursor-pointer font-semibold underline-offset-4 hover:underline"
      >
        Evotrone
      </a>
    </p>
  );
}
