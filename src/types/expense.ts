import type { Timestamp } from "firebase/firestore";
import type { ExpenseWeather } from "@/types/weather";

export type ExpenseCategory = "food" | "transport" | "stay" | "ticket" | "sight" | "shopping" | "other";

/** even：所有參與者均分。custom：每個人的金額由使用者自己填。 */
export type SplitMode = "even" | "custom";

export interface ExpenseCategoryMeta {
  value: ExpenseCategory;
  label: string;
  icon: string;
}

/*
  三個 icon 後面跟著一個看不見的 U+FE0F（變體選擇符），不要手滑刪掉。

  U+1F37D（餐飲）、U+1F39F（門票）、U+1F6CD（購物）在 Unicode 裡的預設是
  **文字呈現**而不是 emoji 呈現，所以系統會把它們畫成單色字符 —— 一排六個
  分類裡就那三個是灰黑的。另外三個預設就是彩色，所以不需要這個字元。

  加上 U+FE0F 才是強制彩色的標準做法。用別的 emoji 換掉它們也可以，
  但那是為了繞過一個有正解的問題而改掉使用者已經認得的圖示。
*/
export const EXPENSE_CATEGORIES: ExpenseCategoryMeta[] = [
  { value: "food", label: "餐飲", icon: "🍽️" },
  { value: "transport", label: "交通", icon: "🚗" },
  { value: "stay", label: "住宿", icon: "🏨" },
  { value: "ticket", label: "門票", icon: "🎟️" },
  { value: "sight", label: "景點", icon: "🏞️" },
  { value: "shopping", label: "購物", icon: "🛍️" },
  { value: "other", label: "其他", icon: "📦" }
];

export const DEFAULT_CATEGORY: ExpenseCategory = "food";

export function categoryMeta(value: ExpenseCategory): ExpenseCategoryMeta {
  return EXPENSE_CATEGORIES.find(item => item.value === value) ?? { value, label: value, icon: "📦" };
}

/**
 * 支出發生的地點。用 Google Places 選的會有完整資訊，
 * 沒設定地點服務金鑰時使用者仍可以只打名稱，其餘欄位是 null。
 */
export interface ExpensePlace {
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  placeId: string | null;
}

/**
 * 支出的收據照片。用兩個欄位表達三種狀態，不另外開 status 欄位，
 * 因為多一個列舉就多一個會跟實際欄位對不上的機會。
 *
 *   path=null, localId="xxx"  待上傳（照片還在拍攝者的手機裡）
 *   path="...", localId=null  已上傳
 *   receipt 整個是 null        這筆支出沒有收據
 */
export interface ExpenseReceipt {
  /** Storage 物件路徑。等上傳時是 null。 */
  path: string | null;
  /** 本機待上傳佇列的 key。上傳成功後設回 null。 */
  localId: string | null;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** 原幣別最小單位的整數，例如 THB 450.00 存成 45000。 */
  amount: number;
  currency: string;
  /**
   * 記帳當下的匯率：1 單位 currency 等於多少任務主要幣別。
   * 同幣別是 1。這個功能之前建立的舊資料可能是 null。
   */
  rate: number | null;
  /** amount 用 rate 換算成任務主要幣別後的最小單位整數。舊資料可能是 null。 */
  baseAmount: number | null;
  paidBy: string;
  splitMode: SplitMode;
  /** uid 對應該人分攤的原幣別金額，只包含有參與的人，總和等於 amount。 */
  splits: Record<string, number>;
  /** 選填，沒填就是 null。 */
  place: ExpensePlace | null;
  /**
   * 那天那個地點的天氣。**選填**：地點沒有座標、API 查不到、或離線記帳
   * 還沒被觸發器補寫時都是 null。缺席是正常狀態，不是錯誤。
   */
  weather?: ExpenseWeather | null;
  /** 收據照片，選填。這個功能之前建立的舊資料是 null。 */
  receipt: ExpenseReceipt | null;
  /**
   * 這筆支出的補充說明，最多 500 字。空字串代表沒有備註。
   *
   * 用空字串而不是 null：place 與 receipt 是物件，「沒有」只能用 null 表達；
   * 純字串的空值就是空字串，模板也不用寫 `note ?? ""`。
   */
  note: string;
  /**
   * 消費實際發生的日期，`"YYYY-MM-DD"`。
   * 用字串不用 Timestamp 是因為日期不該有時區：在曼谷凌晨買的東西，
   * 存成 Timestamp 之後換個時區看會變成前一天。
   * 這個欄位之前建立的舊資料是 null，顯示與排序會退回用 `createdAt`。
   */
  date: string | null;
  /**
   * 消費發生的時間，`"HH:MM"`（24 小時制）。空字串代表沒記時間。
   *
   * 跟 `date` 一樣是本地時間的字串，不是 Timestamp —— 「中午十二點吃的」
   * 換個時區看還是中午十二點。
   *
   * 用空字串而不是 null，理由同 `note`：純字串的空值就是空字串。
   * 這個欄位之前建立的舊資料讀出來也是空字串。
   */
  time: string;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: string;
  rate: number;
  baseAmount: number;
  paidBy: string;
  splitMode: SplitMode;
  splits: Record<string, number>;
  place: ExpensePlace | null;
  receipt: ExpenseReceipt | null;
  note: string;
  date: string;
  time: string;
  /**
   * 表單預覽拿到的天氣。查不到就是 null —— 那時 `onExpenseWeather` 會在
   * 文件建立後補寫，所以離線記的帳最後還是會有。
   */
  weather: ExpenseWeather | null;
}
