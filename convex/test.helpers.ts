/// <reference types="vite/client" />
// Test-only helpers (the extra dot in the file name keeps Convex from deploying it).
import { convexTest } from "convex-test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { registerPassword } from "@convex-dev/auth/components/password/test";
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

/** A fresh test backend with the auth components mounted like in convex.config.ts. */
export function newTest() {
  const t = convexTest(schema, modules);
  registerCore(t);
  registerPassword(t);
  registerUsername(t);
  return t;
}

/** Creates an account for `name` and returns a client signed in as it. */
export async function signUp(t: ReturnType<typeof newTest>, { name }: { name: string }) {
  const result = await t.mutation(api.auth.signUpWithUsernamePassword, {
    username: name.toLowerCase(),
    password: "correct horse battery staple",
  });
  if (result.status !== "complete") {
    throw new Error(`Sign-up failed: ${JSON.stringify(result.userError)}`);
  }
  const client = t.withIdentity(sessionIdentity(result.tokens));
  await client.mutation(api.users.updateCurrentUser, { name });
  return client;
}
