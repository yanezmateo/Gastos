import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMonthKeyFromDate } from "@/lib/formatters";
import { cleanMerchantName } from "@/lib/apple-pay-parser";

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
    amount?: number;
    currency?: "UYU" | "USD";
    category_id?: string | null;
    merchant_clean?: string;
    notes?: string | null;
    occurred_at?: string;
    learn_merchant?: boolean;
    entry_type?: "expense" | "income";
  };

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.amount !== undefined) {
    const num = Number(body.amount);
    if (!Number.isFinite(num) || num <= 0) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }
    updates.amount = Math.round(num * 100) / 100;
  }

  if (body.currency === "UYU" || body.currency === "USD") {
    updates.currency = body.currency;
  }

  if (body.category_id !== undefined) {
    updates.category_id = body.category_id || null;
  }

  if (body.entry_type === "income" || body.entry_type === "expense") {
    updates.entry_type = body.entry_type;
    if (body.entry_type === "income") {
      updates.category_id = null;
    }
  }

  if (body.merchant_clean !== undefined) {
    updates.merchant_clean = cleanMerchantName(body.merchant_clean);
  }

  if (body.notes !== undefined) {
    updates.notes = body.notes ? body.notes.trim() : null;
  }

  if (body.occurred_at !== undefined) {
    const dt = new Date(body.occurred_at);
    if (!Number.isNaN(dt.getTime())) {
      updates.occurred_at = dt.toISOString();
      updates.month_key = getMonthKeyFromDate(dt);
    }
  }

  const { data: updated, error } = await supabase
    .from("expenses")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "No encontrado" }, { status: 404 });
  }

  // Aprender regla del comercio si se asigno categoria y tiene normalized_merchant
  if (
    body.learn_merchant !== false &&
    updated.entry_type !== "income" &&
    updated.category_id &&
    updated.normalized_merchant &&
    updated.source === "apple_pay"
  ) {
    await supabase.from("merchant_rules").upsert(
      {
        user_id: user.id,
        normalized_merchant: updated.normalized_merchant,
        display_name: updated.merchant_clean,
        category_id: updated.category_id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,normalized_merchant" },
    );
  }

  return NextResponse.json({ expense: { ...updated, amount: Number(updated.amount) } });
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
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
