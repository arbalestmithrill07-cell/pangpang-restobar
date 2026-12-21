import { ConvexError } from "convex/values";

/** Readable message from a Convex mutation error, or a fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ConvexError && typeof error.data?.message === "string"
    ? error.data.message
    : fallback;
}
