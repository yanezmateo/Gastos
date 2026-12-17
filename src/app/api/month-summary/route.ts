import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  formatMonthLabel,
  getCurrentMonthKey,
  isValidMonthKey,
  shiftMonthKey,
} from "@/lib/formatters";
import {
  ensureUserSeeded,
  getEffectiveSalary,
  getUserCategories,
} from "@/lib/recurring";
import type { Expense, MonthlyTrendPoint, Profile, RecurringRule } from "@/lib/types";

export async function GET(request: Request) {
  try {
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
    const startTrendMonth = shiftMonthKey(monthKey, -5);

    const [profileRes, salaryUYU, initialCategories, rulesRes, monthExpensesRes, trendRes] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
        getEffectiveSalary(supabase, user.id, monthKey),
        getUserCategories(supabase, user.id),
        supabase
          .from("recurring_rules")
          .select("*")
          .eq("user_id", user.id)
          .order("day_of_month", { ascending: true }),
        supabase
          .from("expenses")
          .select("*")
          .eq("user_id", user.id)
          .eq("month_key", monthKey)
          .order("occurred_at", { ascending: false }),
        supabase
          .from("expenses")
          .select("month_key, amount, currency, category_id, entry_type")
          .eq("user_id", user.id)
          .gte("month_key", startTrendMonth)
          .lte("month_key", monthKey),
      ]);

    let profile = profileRes.data as Profile | null;
    let categories = initialCategories;

    if (!profile || categories.length === 0) {
      await ensureUserSeeded(supabase, user.id, user.email);
      const [seededProfileRes, seededCategories] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", user.id).single(),
        getUserCategories(supabase, user.id),
      ]);
      profile = seededProfileRes.data as Profile;
      categories = seededCategories;
    }

    const recurringRules = (rulesRes.data ?? []) as RecurringRule[];
    const expenses: Expense[] = (monthExpensesRes.data ?? []).map((row) => ({
      ...row,
      amount: Number(row.amount),
      entry_type: row.entry_type === "income" ? "income" : "expense",
    })) as Expense[];

    const trendRows = [...(trendRes.data ?? [])];

    // Materializamos gastos fijos faltantes en memoria usando lo ya consultado
    if (monthKey <= currentMonthKey && recurringRules.length > 0) {
      const existingRuleIds = new Set(
        expenses
          .map((e) => e.recurring_rule_id)
          .filter((id): id is string => Boolean(id)),
      );

      const activeForMonth = recurringRules.filter((rule) => {
        if (!rule.is_active) return false;
        if (rule.start_month > monthKey) return false;
        if (rule.end_month && rule.end_month < monthKey) return false;
        return true;
      });

      const [y, m] = monthKey.split("-").map(Number);
      const toInsert = activeForMonth
        .filter((rule) => !existingRuleIds.has(rule.id))
        .map((rule) => {
          const day = String(Math.min(28, Math.max(1, rule.day_of_month))).padStart(2, "0");
          const occurredAt = `${y}-${String(m).padStart(2, "0")}-${day}T12:00:00-03:00`;

          return {
            user_id: user.id,
            category_id: rule.category_id,
            recurring_rule_id: rule.id,
            amount: rule.amount,
            currency: rule.currency,
            merchant_raw: rule.title,
            merchant_clean: rule.title,
            normalized_merchant: null,
            source: "recurring",
            notes: rule.notes,
            occurred_at: occurredAt,
            month_key: monthKey,
          };
        });

      if (toInsert.length > 0) {
        const { data: insertedRows, error: insertError } = await supabase
          .from("expenses")
          .insert(toInsert)
          .select("*");

        if (insertError) {
          console.error("Error materializing recurring expenses:", insertError);
        } else if (insertedRows && insertedRows.length > 0) {
          for (const row of insertedRows) {
            const typed: Expense = {
              ...row,
              amount: Number(row.amount),
              entry_type: row.entry_type === "income" ? "income" : "expense",
            } as Expense;
            expenses.push(typed);
            trendRows.push({
              month_key: typed.month_key,
              amount: typed.amount,
              currency: typed.currency,
              category_id: typed.category_id,
              entry_type: typed.entry_type ?? "expense",
            });
          }
          expenses.sort(
            (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
          );
        }
      }
    }

    const unnecessaryCatIds = new Set(
      categories.filter((c) => c.is_unnecessary).map((c) => c.id),
    );

    let uyu = 0;
    let usd = 0;
    let extraIncomeUYU = 0;
    let extraIncomeUSD = 0;
    let unnecessaryUYU = 0;
    let unnecessaryCount = 0;
    let uncategorizedCount = 0;

    for (const exp of expenses) {
      const amt = Number(exp.amount);
      if (exp.entry_type === "income") {
        if (exp.currency === "USD") {
          extraIncomeUSD += amt;
        } else {
          extraIncomeUYU += amt;
        }
        continue;
      }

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

    for (const row of trendRows) {
      if (row.entry_type === "income") continue;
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

    const totalIncomeUYU = Math.round((salaryUYU + extraIncomeUYU) * 100) / 100;

    return NextResponse.json({
      monthKey,
      profile,
      salaryUYU,
      categories,
      expenses,
      recurringRules,
      totals: {
        uyu: Math.round(uyu * 100) / 100,
        usd: Math.round(usd * 100) / 100,
        availableUYU: Math.round((salaryUYU + extraIncomeUYU - uyu) * 100) / 100,
        extraIncomeUYU: Math.round(extraIncomeUYU * 100) / 100,
        extraIncomeUSD: Math.round(extraIncomeUSD * 100) / 100,
        totalIncomeUYU,
        unnecessaryUYU: Math.round(unnecessaryUYU * 100) / 100,
        unnecessaryCount,
        uncategorizedCount,
      },
      trend6Months: Array.from(trendMap.values()),
    });
  } catch (err) {
    console.error("Unexpected error in /api/month-summary:", err);
    return NextResponse.json(
      { error: "No se pudo cargar el resumen mensual" },
      { status: 500 },
    );
  }
}
