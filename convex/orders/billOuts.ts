import { paginationOptsValidator } from "convex/server";
import { query } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";
import { requireAdmin } from "../lib/auth";

/** Admin-only log of every bill-out (paid bills), newest first. */
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("orders")
      // Paid bills not cleared from reports
      .withIndex("by_status_and_clearBatchId_and_closedAt", (q) =>
        q.eq("status", "paid").eq("clearBatchId", undefined),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    // One lookup per distinct team member, not per bill
    const userIds = [
      ...new Set(result.page.flatMap((o) => [o.openedBy, o.closedBy]).filter((id): id is Id<"users"> => !!id)),
    ];
    const users = await Promise.all(userIds.map((id) => ctx.db.get("users", id)));
    const names = new Map(users.flatMap((u) => (u ? [[u._id, u.name ?? u.username ?? "Team member"] as const] : [])));
    const nameOf = (id: Id<"users"> | undefined) => (id ? names.get(id) ?? "Team member" : "Unknown");

    return {
      ...result,
      page: result.page.map((o) => ({
        _id: o._id,
        kind: o.kind,
        label: o.label,
        guests: o.guests,
        itemCount: o.itemCount,
        subtotal: o.subtotal,
        discountAmount: o.discountAmount,
        total: o.total,
        openedAt: o.openedAt,
        closedAt: o.closedAt ?? o.openedAt,
        method: o.payment?.method ?? null,
        reference: o.payment?.reference ?? null,
        openedByName: nameOf(o.openedBy),
        closedByName: nameOf(o.closedBy),
      })),
    };
  },
});
