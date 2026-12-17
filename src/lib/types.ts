export type Currency = "UYU" | "USD";

export type EntryType = "expense" | "income";

export type ExpenseSource = "apple_pay" | "manual" | "recurring";

export interface Profile {
  user_id: string;
  display_name: string | null;
  timezone: string;
  salary_pay_day: number;
  onboarding_completed: boolean;
}

export interface Category {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  color: string;
  icon: string;
  is_unnecessary: boolean;
  sort_order: number;
  is_archived: boolean;
}

export interface RecurringRule {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  currency: Currency;
  category_id: string | null;
  day_of_month: number;
  start_month: string;
  end_month: string | null;
  is_active: boolean;
  notes: string | null;
}

export interface Expense {
  id: string;
  user_id: string;
  category_id: string | null;
  recurring_rule_id: string | null;
  amount: number;
  currency: Currency;
  merchant_raw: string | null;
  merchant_clean: string;
  normalized_merchant: string | null;
  source: ExpenseSource;
  card_name: string | null;
  notes: string | null;
  occurred_at: string;
  month_key: string;
  entry_type?: EntryType;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  uyu: number;
  usd: number;
  unnecessaryUYU: number;
}

export interface MonthSummaryPayload {
  monthKey: string;
  profile: Profile;
  salaryUYU: number;
  categories: Category[];
  expenses: Expense[];
  recurringRules: RecurringRule[];
  totals: {
    uyu: number;
    usd: number;
    availableUYU: number;
    extraIncomeUYU?: number;
    extraIncomeUSD?: number;
    totalIncomeUYU?: number;
    unnecessaryUYU: number;
    unnecessaryCount: number;
    uncategorizedCount: number;
  };
  trend6Months: MonthlyTrendPoint[];
}
