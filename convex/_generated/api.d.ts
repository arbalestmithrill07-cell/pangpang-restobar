/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as events_billing from "../events/billing.js";
import type * as events_events from "../events/events.js";
import type * as expenses_aggregate from "../expenses/aggregate.js";
import type * as expenses_expenses from "../expenses/expenses.js";
import type * as inventory_autoStock from "../inventory/autoStock.js";
import type * as inventory_items from "../inventory/items.js";
import type * as inventory_usage from "../inventory/usage.js";
import type * as inventory_validation from "../inventory/validation.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_range from "../lib/range.js";
import type * as menu_items from "../menu/items.js";
import type * as menu_seedData from "../menu/seedData.js";
import type * as menu_validation from "../menu/validation.js";
import type * as orders_billOuts from "../orders/billOuts.js";
import type * as orders_helpers from "../orders/helpers.js";
import type * as orders_orders from "../orders/orders.js";
import type * as orders_pricing from "../orders/pricing.js";
import type * as orders_tables from "../orders/tables.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  "events/billing": typeof events_billing;
  "events/events": typeof events_events;
  "expenses/aggregate": typeof expenses_aggregate;
  "expenses/expenses": typeof expenses_expenses;
  "inventory/autoStock": typeof inventory_autoStock;
  "inventory/items": typeof inventory_items;
  "inventory/usage": typeof inventory_usage;
  "inventory/validation": typeof inventory_validation;
  "lib/auth": typeof lib_auth;
  "lib/range": typeof lib_range;
  "menu/items": typeof menu_items;
  "menu/seedData": typeof menu_seedData;
  "menu/validation": typeof menu_validation;
  "orders/billOuts": typeof orders_billOuts;
  "orders/helpers": typeof orders_helpers;
  "orders/orders": typeof orders_orders;
  "orders/pricing": typeof orders_pricing;
  "orders/tables": typeof orders_tables;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
