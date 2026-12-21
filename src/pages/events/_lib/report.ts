import { format, parseISO } from "date-fns";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api.js";
import { pdfPeso } from "@/lib/pdf/core.ts";
import { CENTER, RIGHT, addStats, addTable, finishReport, startReport } from "@/lib/pdf/report.ts";
import { PAYMENT_LABELS } from "../../orders/_lib/types.ts";
import type { EventDoc } from "../_components/event-dialog.tsx";
import { eventSetupLabel } from "./labels.ts";

type Monitor = NonNullable<FunctionReturnType<typeof api.events.events.getMonitor>>;

const STATUS_LABELS: Record<EventDoc["status"], string> = {
  upcoming: "Upcoming",
  ongoing: "Live",
  completed: "Completed",
  cancelled: "Cancelled",
};

const day = (d: string) => format(parseISO(d), "MMM d, yyyy");

/** Schedule of all events. */
export async function buildEventsReport(events: EventDoc[]) {
  const list = events.slice().sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const booked = list.filter((e) => e.status !== "cancelled");
  const r = await startReport("Events Report", `${list.length} event${list.length === 1 ? "" : "s"} on record`);
  addStats(r, [
    { label: "Events", value: String(booked.length) },
    { label: "Total pax", value: String(booked.reduce((s, e) => s + e.pax, 0)) },
    { label: "Package value", value: pdfPeso(booked.reduce((s, e) => s + e.packageTotal, 0)) },
    { label: "Balance due", value: pdfPeso(booked.reduce((s, e) => s + e.balanceDue, 0)) },
  ]);
  addTable(r, {
    title: "Event schedule",
    head: ["Date", "Event", "Client", "Room / billing", "Pax", "Status", "Package value", "Downpayment", "Balance"],
    body: list.map((e) => [
      day(e.eventDate),
      e.name,
      e.clientName,
      eventSetupLabel(e),
      String(e.pax),
      STATUS_LABELS[e.status],
      pdfPeso(e.packageTotal),
      pdfPeso(e.downpayment),
      pdfPeso(e.balanceDue),
    ]),
    columnStyles: { 4: CENTER, 6: RIGHT, 7: RIGHT, 8: RIGHT },
  });
  return finishReport(r);
}

/** Full sales summary for one event. */
export async function buildEventSummary(data: Monitor) {
  const { event } = data;
  const r = await startReport(
    `Event Summary - ${event.name}`,
    `${format(parseISO(event.eventDate), "EEEE, MMMM d, yyyy")}  |  ${event.clientName}  |  ${eventSetupLabel(event)}  |  ${STATUS_LABELS[event.status]}`,
  );
  addStats(r, [
    { label: "Package value", value: pdfPeso(event.packageTotal) },
    { label: "Downpayment", value: pdfPeso(event.downpayment) },
    { label: "Balance due", value: pdfPeso(event.balanceDue) },
    { label: "Event area sales", value: pdfPeso(data.paidSales) },
  ]);
  if (event.billing === "package") addTable(r, {
    title: "Package",
    head: ["Package", "Pax", "Price per pax", "Total"],
    body: [[event.packageName, String(event.pax), pdfPeso(event.pricePerPax), pdfPeso(event.packageTotal)]],
    foot: [["", "", "Less downpayment", `-${pdfPeso(event.downpayment)}`], ["", "", "Balance due", pdfPeso(event.balanceDue)]],
    columnStyles: { 1: CENTER, 2: RIGHT, 3: RIGHT },
  });
  // Only admins receive the bill-out log
  if (data.recentPaid) {
    addTable(r, {
      title: `Paid bills (${data.paidCount})`,
      head: ["Time", "Bill", "Paid by", "Total"],
      body: data.recentPaid.map((o) => [
        format(new Date(o.closedAt), "MMM d, h:mm a"),
        o.label,
        o.method ? PAYMENT_LABELS[o.method] : "-",
        pdfPeso(o.total),
      ]),
      foot: [["", "", "Discounts given", `-${pdfPeso(data.discounts)}`], ["", "", "Paid sales", pdfPeso(data.paidSales)]],
      columnStyles: { 3: RIGHT },
      emptyText: "No paid bills yet.",
    });
  }
  if (data.openTabs.length) {
    addTable(r, {
      title: "Still open",
      head: ["Tab", "Guests", "Items", "Running total"],
      body: data.openTabs.map((t) => [t.label, String(t.guests), String(t.itemCount), pdfPeso(t.total)]),
      columnStyles: { 1: CENTER, 2: CENTER, 3: RIGHT },
    });
  }
  if (event.notes) {
    addTable(r, { title: "Notes", head: ["Notes"], body: [[event.notes]] });
  }
  return finishReport(r);
}
