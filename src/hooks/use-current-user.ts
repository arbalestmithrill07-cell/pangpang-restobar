import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";

export function useCurrentUser() {
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.getCurrentUser, isAuthenticated ? {} : "skip");
  return {
    user,
    isLoading: isAuthenticated && user === undefined,
    isAdmin: user?.role === "admin" && user.status === "approved",
  };
}
