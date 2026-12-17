import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMonthKey } from "@/lib/formatters";
import {
  ensureMonthRecurringExpenses,
  ensureUserSeeded,
  getUserCategories,
} from "@/lib/recurring";
import type { Currency } from "@/lib/types";

interface OnboardingRecurringInput {
  title: string;
  amount: number;
  currency: Currency;
  categorySlug: string;
  dayOfMonth?: number;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = (await request.json()) as {
    displayName?: string;
    salaryUYU: number;
    salaryPayDay?: number;
    recurringItems?: OnboardingRecurringInput[];
  };

  const salaryAmount = Number(body.salaryUYU);
  if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
    return NextResponse.json({ error: "El sueldo debe ser un número válido" }, { status: 400 });
  }

  const payDay = Math.min(28, Math.max(1, Math.round(Number(body.salaryPayDay) || 1)));
  const currentMonth = getCurrentMonthKey();

  await ensureUserSeeded(supabase, user.id, user.email);
  const categories = await getUserCategories(supabase, user.id);
  const slugToId = new Map(categories.map((c) => [c.slug, c.id]));

  await supabase.from("profiles").upsert(
    {
      user_id: user.id,
      display_name: body.displayName?.trim() || undefined,
      salary_pay_day: payDay,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  await supabase.from("salary_history").upsert(
    {
      user_id: user.id,
      amount: Math.round(salaryAmount * 100) / 100,
      currency: "UYU",
      effective_from: currentMonth,
    },
    { onConflict: "user_id,currency,effective_from" },
  );

  const validItems = (body.recurringItems ?? []).filter(
    (item) => item.title.trim() && Number(item.amount) > 0,
  );

  if (validItems.length > 0) {
    await supabase.from("recurring_rules").insert(
      validItems.map((item) => ({
        user_id: user.id,
        title: item.title.trim(),
        amount: Math.round(Number(item.amount) * 100) / 100,
        currency: item.currency === "USD" ? "USD" : "UYU",
        category_id: slugToId.get(item.categorySlug) ?? slugToId.get("otros") ?? null,
        day_of_month: Math.min(28, Math.max(1, Math.round(item.dayOfMonth || 1))),
        start_month: currentMonth,
        is_active: true,
      })),
    );
  }

  await ensureMonthRecurringExpenses(supabase, user.id, currentMonth, currentMonth);

  return NextResponse.json({ ok: true });
}
