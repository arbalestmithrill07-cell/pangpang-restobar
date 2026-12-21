import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { components } from "./_generated/api";
import { roleValidator, statusValidator } from "./schema";
import {
  getCurrentUser as getCurrentUserFromAuth,
  getCurrentUserOrThrow,
  requireAdmin,
} from "./lib/auth";

/** Role and status for a new account: the very first one becomes the owner/admin. */
async function initialAccess(ctx: MutationCtx) {
  const anyApproved = await ctx.db
    .query("users")
    .withIndex("by_status", (q) => q.eq("status", "approved"))
    .first();
  return anyApproved === null
    ? ({ role: "admin", status: "approved" } as const)
    : ({ role: "staff", status: "pending" } as const);
}

/** Called by Convex Auth when someone creates an account. */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", await initialAccess(ctx));
  },
});

/**
 * Saves the signed-in user's display name and username, and fills in access
 * fields if they are missing. Called right after sign-up.
 */
export const updateCurrentUser = mutation({
  args: { name: v.optional(v.string()) },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const username =
      (await ctx.runQuery(components.authUsername.public.getUsername, {
        userId: user._id,
      })) ?? undefined;
    const name = args.name?.trim();
    if (name !== undefined && name.length > 80) {
      throw new ConvexError({ message: "Name is too long", code: "BAD_REQUEST" });
    }
    const access = !user.status || !user.role ? await initialAccess(ctx) : {};
    await ctx.db.patch("users", user._id, {
      ...access,
      ...(name ? { name } : {}),
      ...(username && username !== user.username ? { username } : {}),
    });
    return user._id;
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    return await getCurrentUserFromAuth(ctx);
  },
});

export const listTeam = query({
  args: { status: statusValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await ctx.db
      .query("users")
      .withIndex("by_status", (q) => q.eq("status", args.status))
      .take(200);
  },
});

export const pendingCount = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db
      .query("users")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(10);
    return rows.length;
  },
});

export const setStatus = mutation({
  args: { userId: v.id("users"), status: statusValidator },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (admin._id === args.userId) {
      throw new ConvexError({ message: "You cannot change your own access", code: "BAD_REQUEST" });
    }
    const target = await ctx.db.get("users", args.userId);
    if (!target) {
      throw new ConvexError({ message: "Team member not found", code: "NOT_FOUND" });
    }
    await ctx.db.patch("users", args.userId, { status: args.status });
    return null;
  },
});

export const setRole = mutation({
  args: { userId: v.id("users"), role: roleValidator },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (admin._id === args.userId) {
      throw new ConvexError({ message: "You cannot change your own role", code: "BAD_REQUEST" });
    }
    const target = await ctx.db.get("users", args.userId);
    if (!target) {
      throw new ConvexError({ message: "Team member not found", code: "NOT_FOUND" });
    }
    await ctx.db.patch("users", args.userId, { role: args.role });
    return null;
  },
});
