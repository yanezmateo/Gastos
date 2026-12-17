import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMonthKey, isValidMonthKey } from "@/lib/formatters";
import { ensureMonthRecurringExpenses } from "@/lib/recurring";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = (await request.json()) as {
    title?: string;
    amount?: number;
    currency?: "UYU" | "USD";
    category_id?: string | null;
    day_of_month?: number;
    start_month?: string;
    notes?: string;
  };

  const title = body.title?.trim();
  const amount = Number(body.amount);
  if (!title || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Completá nombre y monto válido" }, { status: 400 });
  }

  const currentMonth = getCurrentMonthKey();
  const startMonth = isValidMonthKey(body.start_month) ? body.start_month : currentMonth;

  const { data, error } = await supabase
    .from("recurring_rules")
    .insert({
      user_id: user.id,
      title,
      amount: Math.round(amount * 100) / 100,
      currency: body.currency === "USD" ? "USD" : "UYU",
      category_id: body.category_id || null,
      day_of_month: Math.min(28, Math.max(1, Math.round(Number(body.day_of_month) || 1))),
      start_month: startMonth,
      is_active: true,
      notes: body.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await ensureMonthRecurringExpenses(supabase, user.id, currentMonth, currentMonth);

  return NextResponse.json({ rule: data }, { status: 201 });
}
