import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMonthKey, isValidMonthKey } from "@/lib/formatters";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = (await request.json()) as {
    amount: number;
    effective_from?: string;
    salary_pay_day?: number;
  };

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return NextResponse.json({ error: "Sueldo inválido" }, { status: 400 });
  }

  const effectiveFrom = isValidMonthKey(body.effective_from)
    ? body.effective_from
    : getCurrentMonthKey();

  const { error } = await supabase.from("salary_history").upsert(
    {
      user_id: user.id,
      amount: Math.round(amount * 100) / 100,
      currency: "UYU",
      effective_from: effectiveFrom,
    },
    { onConflict: "user_id,currency,effective_from" },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (body.salary_pay_day) {
    const payDay = Math.min(28, Math.max(1, Math.round(Number(body.salary_pay_day))));
    await supabase
      .from("profiles")
      .update({ salary_pay_day: payDay, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
  }

  return NextResponse.json({ ok: true, amount, effective_from: effectiveFrom });
}
