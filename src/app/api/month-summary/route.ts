import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  formatMonthLabel,
  getCurrentMonthKey,
  isValidMonthKey,
  shiftMonthKey,
} from "@/lib/formatters";
import {
  ensureMonthRecurringExpenses,
  ensureUserSeeded,
  getEffectiveSalary,
  getUserCategories,
} from "@/lib/recurring";
import type { Expense, MonthlyTrendPoint, Profile } from "@/lib/types";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const currentMonthKey = getCurrentMonthKey();
  const requestedMonth = searchParams.get("month");
  const monthKey = isValidMonthKey(requestedMonth) ? requestedMonth : currentMonthKey;

  await ensureUserSeeded(supabase, user.id, user.email);

  const [profileRes, salaryUYU, categories, recurringRules] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).single(),
    getEffectiveSalary(supabase, user.id, monthKey),
    getUserCategories(supabase, user.id),
    ensureMonthRecurringExpenses(supabase, user.id, monthKey, currentMonthKey),
  ]);

  const { data: monthExpensesRaw } = await supabase
    .from("expenses")
    .select("*")
    .eq("user_id", user.id)
    .eq("month_key", monthKey)
    .order("occurred_at", { ascending: false });

  const expenses = (monthExpensesRaw ?? []).map((row) => ({
    ...row,
    amount: Number(row.amount),
  })) as Expense[];

  const unnecessaryCatIds = new Set(
    categories.filter((c) => c.is_unnecessary).map((c) => c.id),
  );

  let uyu = 0;
  let usd = 0;
  let unnecessaryUYU = 0;
  let unnecessaryCount = 0;
  let uncategorizedCount = 0;

  for (const exp of expenses) {
    const amt = Number(exp.amount);
    if (exp.currency === "USD") {
      usd += amt;
    } else {
      uyu += amt;
    }
    if (!exp.category_id) {
      uncategorizedCount += 1;
    } else if (unnecessaryCatIds.has(exp.category_id)) {
      if (exp.currency === "UYU") unnecessaryUYU += amt;
      unnecessaryCount += 1;
    }
  }

  // Tendencia de 6 meses terminando en monthKey
  const startTrendMonth = shiftMonthKey(monthKey, -5);
  const { data: trendRows } = await supabase
    .from("expenses")
    .select("month_key, amount, currency, category_id")
    .eq("user_id", user.id)
    .gte("month_key", startTrendMonth)
    .lte("month_key", monthKey);

  const trendMap = new Map<string, MonthlyTrendPoint>();
  for (let i = -5; i <= 0; i++) {
    const mk = shiftMonthKey(monthKey, i);
    trendMap.set(mk, {
      monthKey: mk,
      label: formatMonthLabel(mk, true).split(" ")[0],
      uyu: 0,
      usd: 0,
      unnecessaryUYU: 0,
    });
  }

  for (const row of trendRows ?? []) {
    const point = trendMap.get(row.month_key as string);
    if (!point) continue;
    const amt = Number(row.amount);
    if (row.currency === "USD") {
      point.usd += amt;
    } else {
      point.uyu += amt;
      if (row.category_id && unnecessaryCatIds.has(row.category_id as string)) {
        point.unnecessaryUYU += amt;
      }
    }
  }

  return NextResponse.json({
    monthKey,
    profile: profileRes.data as Profile,
    salaryUYU,
    categories,
    expenses,
    recurringRules,
    totals: {
      uyu: Math.round(uyu * 100) / 100,
      usd: Math.round(usd * 100) / 100,
      availableUYU: Math.round((salaryUYU - uyu) * 100) / 100,
      unnecessaryUYU: Math.round(unnecessaryUYU * 100) / 100,
      unnecessaryCount,
      uncategorizedCount,
    },
    trend6Months: Array.from(trendMap.values()),
  });
}
