import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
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
    is_active?: boolean;
    sync_month_key?: string;
  };

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: nowIso };
  if (body.title !== undefined) updates.title = body.title.trim();
  if (body.amount !== undefined) updates.amount = Math.round(Number(body.amount) * 100) / 100;
  if (body.currency === "UYU" || body.currency === "USD") updates.currency = body.currency;
  if (body.category_id !== undefined) updates.category_id = body.category_id || null;
  if (body.day_of_month !== undefined) {
    updates.day_of_month = Math.min(28, Math.max(1, Math.round(body.day_of_month)));
  }
  if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);

  const { data, error } = await supabase
    .from("recurring_rules")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Sincronizar el gasto ya materializado del mes indicado si cambiaron sus datos
  if (body.sync_month_key && /^\d{4}-\d{2}-\d{2}$/.test(body.sync_month_key)) {
    const expenseUpdates: Record<string, unknown> = { updated_at: nowIso };
    let hasExpenseChanges = false;

    if (body.title !== undefined) {
      expenseUpdates.merchant_raw = updates.title;
      expenseUpdates.merchant_clean = updates.title;
      hasExpenseChanges = true;
    }
    if (body.amount !== undefined) {
      expenseUpdates.amount = updates.amount;
      hasExpenseChanges = true;
    }
    if (body.currency === "UYU" || body.currency === "USD") {
      expenseUpdates.currency = body.currency;
      hasExpenseChanges = true;
    }
    if (body.category_id !== undefined) {
      expenseUpdates.category_id = updates.category_id;
      hasExpenseChanges = true;
    }
    if (body.day_of_month !== undefined) {
      const [y, m] = body.sync_month_key.split("-");
      const day = String(updates.day_of_month).padStart(2, "0");
      expenseUpdates.occurred_at = `${y}-${m}-${day}T12:00:00-03:00`;
      hasExpenseChanges = true;
    }

    if (hasExpenseChanges) {
      await supabase
        .from("expenses")
        .update(expenseUpdates)
        .eq("user_id", user.id)
        .eq("recurring_rule_id", id)
        .eq("month_key", body.sync_month_key);
    }
  }

  return NextResponse.json({ rule: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { error } = await supabase
    .from("recurring_rules")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
