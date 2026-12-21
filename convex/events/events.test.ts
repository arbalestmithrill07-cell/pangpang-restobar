import { newTest, signUp } from "../test.helpers";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";
import { modules } from "../test.setup";

const admin = { name: "Admin" };
const staff = { name: "Staff" };

async function setup() {
  const t = newTest();
  const asAdmin = await signUp(t, admin);
  const asStaff = await signUp(t, staff);
  await asAdmin.mutation(api.users.updateCurrentUser, {});
  const staffId = await asStaff.mutation(api.users.updateCurrentUser, {});
  await asAdmin.mutation(api.users.setStatus, { userId: staffId, status: "approved" });
  const eventId = await asAdmin.mutation(api.events.events.create, {
    name: "Wedding",
    clientName: "Cruz",
    eventDate: "2026-12-01",
    pax: 50,
    packageName: "Gold",
    pricePerPax: 50_000,
  });
  return { asAdmin, asStaff, eventId };
}

describe("by-order events", () => {
  const orderEvent = {
    name: "Birthday",
    clientName: "Reyes",
    eventDate: "2026-12-05",
    pax: 20,
    packageName: "ignored",
    pricePerPax: 90_000,
    downpayment: 50_000,
    room: "vip_room_2" as const,
    billing: "order" as const,
  };

  it("drops package pricing and keeps the room", async () => {
    const { asAdmin } = await setup();
    const eventId = await asAdmin.mutation(api.events.events.create, orderEvent);
    const data = await asAdmin.query(api.events.events.getMonitor, { eventId });
    expect(data?.event.room).toBe("vip_room_2");
    expect(data?.event.packageTotal).toBe(0);
    expect(data?.event.downpayment).toBe(0);
    expect(data?.mainBill).toBeNull();
  });

  it("reuses one event bill and keeps it out of the extra tabs", async () => {
    const { asAdmin, asStaff } = await setup();
    const eventId = await asAdmin.mutation(api.events.events.create, orderEvent);
    const first = await asStaff.mutation(api.events.events.openMainBill, { eventId });
    const second = await asAdmin.mutation(api.events.events.openMainBill, { eventId });
    expect(second).toBe(first);
    const data = await asAdmin.query(api.events.events.getMonitor, { eventId });
    expect(data?.mainBill?._id).toBe(first);
    expect(data?.openTabs).toEqual([]);
  });

  it("refuses an event bill for package events", async () => {
    const { asAdmin, eventId } = await setup();
    await expect(asAdmin.mutation(api.events.events.openMainBill, { eventId })).rejects.toThrow();
  });
});

describe("event permissions", () => {
  it("shows the bill-out log to admins only", async () => {
    const { asAdmin, asStaff, eventId } = await setup();
    const forAdmin = await asAdmin.query(api.events.events.getMonitor, { eventId });
    const forStaff = await asStaff.query(api.events.events.getMonitor, { eventId });
    expect(forAdmin?.recentPaid).toEqual([]);
    expect(forStaff?.recentPaid).toBeNull();
  });

  it("only admins can edit or delete events", async () => {
    const { asStaff, eventId } = await setup();
    await expect(
      asStaff.mutation(api.events.events.update, {
        eventId,
        name: "Changed",
        clientName: "Cruz",
        eventDate: "2026-12-01",
        pax: 50,
        packageName: "Gold",
        pricePerPax: 50_000,
      }),
    ).rejects.toThrow();
    await expect(asStaff.mutation(api.events.events.remove, { eventId })).rejects.toThrow();
    await expect(asStaff.mutation(api.events.events.setStatus, { eventId, status: "cancelled" })).rejects.toThrow();
  });
});
