import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanMerchantName, normalizeMerchant } from "@/lib/apple-pay-parser";

interface CommitItemInput {
  date?: string;
  amount?: number;
  currency?: "UYU" | "USD";
  merchant_clean?: string;
  merchant_raw?: string | null;
  category_id?: string | null;
  notes?: string | null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = (await request.json()) as { items?: CommitItemInput[] };
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const rowsToInsert: Array<{
      user_id: string;
      amount: number;
      currency: "UYU" | "USD";
      category_id: string | null;
      merchant_raw: string;
      merchant_clean: string;
      normalized_merchant: string | null;
      source: "manual";
      notes: string | null;
      occurred_at: string;
      month_key: string;
      raw_payload: { imported_from: string };
    }> = [];

    const rulesByMerchant = new Map<
      string,
      { user_id: string; normalized_merchant: string; display_name: string; category_id: string }
    >();

    for (const item of rawItems) {
      const amount = Math.round(Number(item.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const dateStr =
        item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : null;
      if (!dateStr) continue;

      const currency: "UYU" | "USD" = item.currency === "USD" ? "USD" : "UYU";
      const merchantClean = cleanMerchantName(item.merchant_clean || item.merchant_raw || "Gasto");
      const merchantRaw = String(item.merchant_raw || merchantClean).trim();
      const normalized = normalizeMerchant(merchantClean) || normalizeMerchant(merchantRaw);
      const categoryId = item.category_id || null;

      rowsToInsert.push({
        user_id: user.id,
        amount,
        currency,
        category_id: categoryId,
        merchant_raw: merchantRaw,
        merchant_clean: merchantClean,
        normalized_merchant: normalized || null,
        source: "manual",
        notes: item.notes?.trim() || null,
        occurred_at: `${dateStr}T12:00:00-03:00`,
        month_key: `${dateStr.slice(0, 7)}-01`,
        raw_payload: { imported_from: "screenshot_ai" },
      });

      if (normalized && categoryId) {
        rulesByMerchant.set(normalized, {
          user_id: user.id,
          normalized_merchant: normalized,
          display_name: merchantClean,
          category_id: categoryId,
        });
      }
    }

    if (rowsToInsert.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No hay gastos válidos seleccionados para importar." },
        { status: 400 },
      );
    }

    const { error: insertError } = await supabase.from("expenses").insert(rowsToInsert);
    if (insertError) {
      console.error("Error inserting imported expenses:", insertError);
      return NextResponse.json(
        { ok: false, error: insertError.message },
        { status: 400 },
      );
    }

    const rules = Array.from(rulesByMerchant.values());
    if (rules.length > 0) {
      const { error: ruleError } = await supabase
        .from("merchant_rules")
        .upsert(rules, { onConflict: "user_id,normalized_merchant" });
      if (ruleError) {
        console.error("Error learning merchant rules from import:", ruleError);
      }
    }

    return NextResponse.json({
      ok: true,
      insertedCount: rowsToInsert.length,
    });
  } catch (err) {
    console.error("Unexpected error in /api/import-screenshots/commit:", err);
    return NextResponse.json(
      { ok: false, error: "Error inesperado al guardar los gastos importados." },
      { status: 500 },
    );
  }
}
