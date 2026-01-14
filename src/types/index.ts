export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface Transaction {
  id: string;
  date: string; // ISO 8601 (YYYY-MM-DD)
  type: TransactionType;
  category: string;
  categoryId?: string; // New ID-based category reference
  amount: number;
  memo: string;
  accountId: string; // 紐づく口座/カードID
  toAccountId?: string; // 振替先口座ID (TRANSFER用)
  createdAt: string;
}

export type AccountType = 'BANK' | 'CREDIT_CARD' | 'CASH' | 'E_MONEY';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number; // 初期残高 or 現在残高

  // Credit Card specific
  closingDay?: number; // 締め日
  paymentDay?: number; // 引き落とし日
  linkedBankAccountId?: string; // 引き落とし銀行口座ID
  paymentDayShift?: 'BEFORE' | 'AFTER' | 'NONE'; // 休日の場合の処理（前倒し、後ろ倒し、なし）
}

export interface AppSettings {
  currency: string;
  theme: 'light' | 'dark' | 'system';
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  categoryId: string; // カテゴリ (食費, 固定費 etc)
  accountId: string; // 支払い元口座
  paymentDay: number; // 毎月の支払日 (1-31, 99=EOM)
  isActive: boolean;
  startDate?: string; // サブスク開始日 (YYYY-MM-DD) - この日付から自動生成を開始
}

export interface Category {
  id: string;
  name: string;
  icon: string; // Material Symbol name
  color?: string;
  type: TransactionType;
}

export interface BudgetBookData {
  transactions: Transaction[];
  accounts: Account[];
  subscriptions: Subscription[];
  categories: Category[];
  settings: AppSettings;
}
