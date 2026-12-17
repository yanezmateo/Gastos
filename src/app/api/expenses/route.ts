import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanMerchantName, normalizeMerchant } from "@/lib/apple-pay-parser";
import { getMonthKeyFromDate } from "@/lib/formatters";

export async function POST(request: Request) {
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
    notes?: string;
    occurred_at?: string;
  };

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Ingresá un monto válido mayor a 0" }, { status: 400 });
  }

  const currency = body.currency === "USD" ? "USD" : "UYU";
  const occurredDate = body.occurred_at ? new Date(body.occurred_at) : new Date();
  const validDate = Number.isNaN(occurredDate.getTime()) ? new Date() : occurredDate;
  const monthKey = getMonthKeyFromDate(validDate);
  const merchantClean = cleanMerchantName(body.merchant_clean || "Gasto manual");
  const normalized = normalizeMerchant(merchantClean) || null;

  const { data, error } = await supabase
    .from("expenses")
    .insert({
      user_id: user.id,
      amount: Math.round(amount * 100) / 100,
      currency,
      category_id: body.category_id || null,
      merchant_raw: merchantClean,
      merchant_clean: merchantClean,
      normalized_merchant: normalized,
      source: "manual",
      notes: body.notes?.trim() || null,
      occurred_at: validDate.toISOString(),
      month_key: monthKey,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ expense: { ...data, amount: Number(data.amount) } }, { status: 201 });
}
