/**
 * 各分類的支出金額與佔比。
 *
 * 用 `baseAmountOf` 取換算後的金額，跟 `settleExpenses` 是同一套規則 ——
 * 缺匯率的支出兩邊都排除。不一致的話圖表的總和會跟結算的總額對不起來，
 * 那比沒有圖表更糟。
 *
 * 純函式，不 import firebase 也不 import vue。
 */
import type { Expense, ExpenseCategory } from "@/types/expense";
import { EXPENSE_CATEGORIES } from "@/types/expense";
import { baseAmountOf, baseSplitsOf } from "@/utils/settlement";

export interface CategoryTotal {
  category: ExpenseCategory;
  /** 主要幣別的最小單位整數。 */
  total: number;
  /** 佔列入金額的百分比，0-100。 */
  share: number;
}

/**
 * 各分類要算誰的錢。all：整趟旅程。myShare：我該分攤的那一份，這趟旅行
 * 真正花在我身上的錢。myPaid：我先付出去的整筆，之後別人會還。
 */
export type CategoryScope = "all" | "myShare" | "myPaid";

export interface CategoryScopeOptions {
  scope?: CategoryScope;
  uid?: string;
  /** 跟傳給 `settleExpenses` 的同一份，分攤的餘數才會分得一樣。 */
  memberOrder?: string[];
}

/** 金額相同時的次要排序依據，讓結果不會因為輸入順序而跳動。 */
const CATEGORY_ORDER = new Map(EXPENSE_CATEGORIES.map((meta, index) => [meta.value, index]));

/**
 * myShare 走 `baseSplitsOf`，跟結算同一個函式 —— 餘數分給誰看 memberOrder，
 * 自己另算會跟「每個人的收支」差幾分錢。
 */
export function categoryTotals(
  expenses: Expense[],
  baseCurrency: string,
  { scope = "all", uid = "", memberOrder = [] }: CategoryScopeOptions = {}
): CategoryTotal[] {
  const totals = new Map<ExpenseCategory, number>();
  let sum = 0;

  for (const expense of expenses) {
    const baseAmount = baseAmountOf(expense, baseCurrency);
    if (baseAmount === null) continue;
    const amount =
      scope === "all"
        ? baseAmount
        : scope === "myPaid"
          ? expense.paidBy === uid
            ? baseAmount
            : 0
          : (baseSplitsOf(expense, baseAmount, memberOrder).get(uid) ?? 0);
    // 跟我無關的支出不要留下一個 0 元的分類。全部模式照舊，0 元的也列。
    if (scope !== "all" && amount === 0) continue;
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + amount);
    sum += amount;
  }

  return [...totals.entries()]
    .map(([category, total]) => ({
      category,
      total,
      share: sum > 0 ? (total / sum) * 100 : 0
    }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        (CATEGORY_ORDER.get(a.category) ?? 0) - (CATEGORY_ORDER.get(b.category) ?? 0)
    );
}
