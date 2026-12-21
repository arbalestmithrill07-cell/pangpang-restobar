export type EventRoom = "vip_room_1" | "vip_room_2";
export type EventBilling = "package" | "order";

export const ROOM_LABELS: Record<EventRoom, string> = {
  vip_room_1: "VIP Room 1",
  vip_room_2: "VIP Room 2",
};

export const BILLING_LABELS: Record<EventBilling, string> = {
  package: "By package",
  order: "By order",
};

/** "VIP Room 1 · By order" style summary for cards and headers. */
export function eventSetupLabel(event: { room?: EventRoom; billing: EventBilling; packageName: string }) {
  const parts = [event.room ? ROOM_LABELS[event.room] : null, event.billing === "order" ? BILLING_LABELS.order : event.packageName];
  return parts.filter(Boolean).join(" · ");
}
