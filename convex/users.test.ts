import { newTest, signUp } from "./test.helpers";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

const alice = { name: "Alice", email: "alice@x.com" };
const bob = { name: "Bob", email: "bob@x.com" };

describe("team approval", () => {
  it("makes the first user an approved admin and later users pending staff", async () => {
    const t = newTest();
    const asAlice = await signUp(t, alice);
    const asBob = await signUp(t, bob);
    await asAlice.mutation(api.users.updateCurrentUser, {});
    await asBob.mutation(api.users.updateCurrentUser, {});

    const a = await asAlice.query(api.users.getCurrentUser, {});
    const b = await asBob.query(api.users.getCurrentUser, {});
    expect(a).toMatchObject({ role: "admin", status: "approved" });
    expect(b).toMatchObject({ role: "staff", status: "pending" });
  });

  it("only admins can approve, and pending users cannot list the team", async () => {
    const t = newTest();
    const asAlice = await signUp(t, alice);
    const asBob = await signUp(t, bob);
    await asAlice.mutation(api.users.updateCurrentUser, {});
    const bobId = await asBob.mutation(api.users.updateCurrentUser, {});

    await expect(asBob.query(api.users.listTeam, { status: "pending" })).rejects.toThrow();
    await expect(
      asBob.mutation(api.users.setStatus, { userId: bobId, status: "approved" }),
    ).rejects.toThrow();

    await asAlice.mutation(api.users.setStatus, { userId: bobId, status: "approved" });
    const b = await asBob.query(api.users.getCurrentUser, {});
    expect(b?.status).toBe("approved");

    // Approved staff still cannot manage the team
    await expect(asBob.query(api.users.listTeam, { status: "approved" })).rejects.toThrow();
  });

  it("prevents admins from changing their own access", async () => {
    const t = newTest();
    const asAlice = await signUp(t, alice);
    const aliceId = await asAlice.mutation(api.users.updateCurrentUser, {});
    await expect(
      asAlice.mutation(api.users.setRole, { userId: aliceId, role: "staff" }),
    ).rejects.toThrow();
  });
});
