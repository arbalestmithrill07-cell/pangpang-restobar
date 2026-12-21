import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api.js";

export type MenuCategory = FunctionReturnType<typeof api.menu.items.getMenu>[number];
export type MenuItem = MenuCategory["items"][number];
