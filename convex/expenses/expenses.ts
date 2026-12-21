import { ConvexError, v } from "convex/values";
import { query } from "../_generated/server";
import { requireAdmin } from "../lib/auth";
import { validateRange } from "../lib/range";
import { summarizeExpenses } from "./aggregate";

const MAX_ROWS = 5000;

/** Spoilage totals for a date range, for the Inventory page (admins only). */
export const spoilageSummary = query({
  args: { start: v.string(), end: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const rangeError = validateRange(args.start, args.end);
    if (rangeError) throw new ConvexError({ message: rangeError, code: "BAD_REQUEST" });
    const rows = await ctx.db
      .query("expenses")
      .withIndex("by_category_and_clearBatchId_and_spentAt", (q) =>
        q
          .eq("category", "spoilage")
          .eq("clearBatchId", undefined)
          .gte("spentAt", args.start)
          .lt("spentAt", args.end),
      )
      .order("desc")
      .take(MAX_ROWS);
    const summary = summarizeExpenses(rows, 0);
    return {
      total: summary.totals.spoilage,
      count: rows.length,
      topSpoiled: summary.topSpoiled,
      recent: rows.slice(0, 8).map((e) => ({
        _id: e._id,
        description: e.description,
        amount: e.amount,
        spentAt: e.spentAt,
        spoilage: e.spoilage,
        recordedByName: e.recordedByName,
      })),
    };
  },
});
