export type ExpenseCategory =
  | "spoilage"
  | "supplies"
  | "utilities"
  | "salaries"
  | "rent"
  | "maintenance"
  | "other";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "spoilage",
  "supplies",
  "utilities",
  "salaries",
  "rent",
  "maintenance",
  "other",
];

export type AggregateExpense = {
  category: ExpenseCategory;
  amount: number;
  spoilage?: { itemName: string; quantity: number; unit: string };
};

/** Totals expenses against net sales. All amounts are centavos. */
export function summarizeExpenses(expenses: AggregateExpense[], netSales: number) {
  const byCategory = new Map<ExpenseCategory, { amount: number; count: number }>(
    EXPENSE_CATEGORIES.map((c) => [c, { amount: 0, count: 0 }]),
  );
  const spoiled = new Map<string, { itemName: string; unit: string; quantity: number; amount: number }>();
  let total = 0;

  for (const e of expenses) {
    total += e.amount;
    const c = byCategory.get(e.category);
    if (c) {
      c.amount += e.amount;
      c.count += 1;
    }
    if (e.spoilage) {
      const key = `${e.spoilage.itemName}\u0000${e.spoilage.unit}`;
      const row = spoiled.get(key) ?? { itemName: e.spoilage.itemName, unit: e.spoilage.unit, quantity: 0, amount: 0 };
      row.quantity = Math.round((row.quantity + e.spoilage.quantity) * 100) / 100;
      row.amount += e.amount;
      spoiled.set(key, row);
    }
  }

  const profit = netSales - total;
  return {
    totals: {
      sales: netSales,
      expenses: total,
      profit,
      // Percent of sales kept after expenses; null when there were no sales
      margin: netSales > 0 ? Math.round((profit / netSales) * 1000) / 10 : null,
      spoilage: byCategory.get("spoilage")?.amount ?? 0,
    },
    byCategory: EXPENSE_CATEGORIES.map((category) => ({ category, ...byCategory.get(category)! })),
    topSpoiled: [...spoiled.values()].sort((a, b) => b.amount - a.amount).slice(0, 10),
  };
}
