import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  cleanMerchantName,
  normalizeMerchant,
  parseCurrency,
  parseFlexibleAmount,
} from "@/lib/apple-pay-parser";
import { getMonthKeyFromDate } from "@/lib/formatters";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Gastos Apple Pay Webhook",
    method: "POST",
  });
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") ?? "";
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";

    let body: Record<string, unknown> = {};
    const rawText = await request.text();
    if (rawText.trim()) {
      try {
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === "object") {
          body = parsed as Record<string, unknown>;
        }
      } catch {
        return NextResponse.json(
          { ok: false, error: "Formato JSON inválido" },
          { status: 400 },
        );
      }
    }

    const token = bearerToken || String(body.token ?? "").trim();
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Token de autorización requerido" },
        { status: 401 },
      );
    }

    const amount = parseFlexibleAmount(body.amount ?? body.monto ?? body.value);
    if (!amount) {
      return NextResponse.json(
        { ok: false, error: "Monto inválido o faltante" },
        { status: 400 },
      );
    }

    const currency = parseCurrency(body.currency ?? body.moneda, body.amount ?? body.monto);
    const merchantRaw = String(
      body.merchant ?? body.comercio ?? body.payee ?? body.description ?? "Pago Apple Pay",
    ).trim();
    const merchantClean = cleanMerchantName(merchantRaw);
    const normalizedMerchant = normalizeMerchant(merchantClean) || normalizeMerchant(merchantRaw);
    const cardName = body.card ? String(body.card).trim() : null;

    let occurredDate = new Date();
    if (body.timestamp || body.date || body.occurred_at) {
      const candidate = new Date(String(body.timestamp ?? body.date ?? body.occurred_at));
      if (!Number.isNaN(candidate.getTime())) {
        occurredDate = candidate;
      }
    }

    const monthKey = getMonthKeyFromDate(occurredDate);
    const idempotencyKey = body.idempotency_key
      ? String(body.idempotency_key).trim()
      : null;

    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const { data, error } = await supabase.rpc("ingest_apple_pay_expense", {
      p_raw_token: token,
      p_amount: amount,
      p_currency: currency,
      p_merchant_raw: merchantRaw,
      p_merchant_clean: merchantClean,
      p_normalized_merchant: normalizedMerchant || null,
      p_card_name: cardName,
      p_occurred_at: occurredDate.toISOString(),
      p_month_key: monthKey,
      p_idempotency_key: idempotencyKey,
      p_raw_payload: body,
    });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }

    const result = (data ?? {}) as { ok?: boolean; status?: string; id?: string; category_id?: string | null };
    if (!result.ok) {
      const code = result.status === "unauthorized" ? 401 : 400;
      return NextResponse.json(result, { status: code });
    }

    const statusCode = result.status === "duplicate_ignored" ? 200 : 201;
    return NextResponse.json(result, { status: statusCode });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error interno" },
      { status: 500 },
    );
  }
}
