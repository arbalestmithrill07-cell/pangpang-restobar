import { useState } from "react";
import type { jsPDF } from "jspdf";
import { Download, FileText, Printer } from "lucide-react";
import { toast } from "sonner";
import { deliverPdf, type PdfMode } from "@/lib/pdf/core.ts";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";

type Props = {
  /** Builds the PDF on demand, so nothing is generated until it's clicked. */
  build: () => Promise<jsPDF>;
  filename: string;
  label?: string;
  variant?: "default" | "secondary" | "ghost";
  disabled?: boolean;
  className?: string;
};

/** "PDF" button with Print and Download options. */
export default function PdfButton({ build, filename, label = "PDF", variant = "secondary", disabled, className }: Props) {
  const [busy, setBusy] = useState(false);

  const run = async (mode: PdfMode) => {
    setBusy(true);
    try {
      deliverPdf(await build(), filename, mode);
    } catch {
      toast.error("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} disabled={disabled || busy} className={className}>
          {busy ? <Spinner /> : <FileText />} {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="cursor-pointer" onSelect={() => run("print")}>
          <Printer /> Print
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onSelect={() => run("download")}>
          <Download /> Download PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
