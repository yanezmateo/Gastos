import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, RecurringRule } from "./types";

const DEFAULT_CATEGORIES = [
  { slug: "supermercado", name: "Supermercado", color: "#5b8c85", icon: "shopping-cart", is_unnecessary: false, sort_order: 1 },
  { slug: "comida", name: "Comida y salidas", color: "#d98a5f", icon: "hamburger", is_unnecessary: false, sort_order: 2 },
  { slug: "transporte", name: "Transporte", color: "#7a8ea3", icon: "car", is_unnecessary: false, sort_order: 3 },
  { slug: "hogar", name: "Hogar y servicios", color: "#816729", icon: "home", is_unnecessary: false, sort_order: 4 },
  { slug: "suscripciones", name: "Suscripciones", color: "#9a8ec2", icon: "repeat", is_unnecessary: false, sort_order: 5 },
  { slug: "salud", name: "Salud", color: "#6fa89b", icon: "heart-pulse", is_unnecessary: false, sort_order: 6 },
  { slug: "compras", name: "Compras personales", color: "#c49ba6", icon: "shopping-bag", is_unnecessary: false, sort_order: 7 },
  { slug: "innecesario", name: "Innecesario", color: "#ff682c", icon: "sparkles", is_unnecessary: true, sort_order: 8 },
  { slug: "otros", name: "Otros", color: "#868784", icon: "tag", is_unnecessary: false, sort_order: 9 },
];

export async function ensureUserSeeded(supabase: SupabaseClient, userId: string, email?: string | null) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (!profile) {
    await supabase.from("profiles").upsert(
      {
        user_id: userId,
        display_name: email ? email.split("@")[0] : "Usuario",
      },
      { onConflict: "user_id" },
    );
  }

  const { data: existingCats } = await supabase
    .from("categories")
    .select("id")
    .eq("user_id", userId)
    .limit(1);

  if (!existingCats || existingCats.length === 0) {
    await supabase.from("categories").upsert(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId })),
      { onConflict: "user_id,slug" },
    );
  }
}

export async function getEffectiveSalary(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string,
): Promise<number> {
  const { data } = await supabase
    .from("salary_history")
    .select("amount")
    .eq("user_id", userId)
    .eq("currency", "UYU")
    .lte("effective_from", monthKey)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data ? Number(data.amount) : 0;
}

export async function ensureMonthRecurringExpenses(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string,
  currentMonthKey: string,
): Promise<RecurringRule[]> {
  const { data: rules } = await supabase
    .from("recurring_rules")
    .select("*")
    .eq("user_id", userId)
    .order("day_of_month", { ascending: true });

  const typedRules = (rules ?? []) as RecurringRule[];

  // Solo materializamos hasta el mes actual para no llenar meses futuros lejanos
  if (monthKey > currentMonthKey) {
    return typedRules;
  }

  const activeForMonth = typedRules.filter((rule) => {
    if (!rule.is_active) return false;
    if (rule.start_month > monthKey) return false;
    if (rule.end_month && rule.end_month < monthKey) return false;
    return true;
  });

  if (activeForMonth.length === 0) {
    return typedRules;
  }

  const { data: existing } = await supabase
    .from("expenses")
    .select("recurring_rule_id")
    .eq("user_id", userId)
    .eq("month_key", monthKey)
    .not("recurring_rule_id", "is", null);

  const existingIds = new Set((existing ?? []).map((row) => row.recurring_rule_id as string));

  const toInsert = activeForMonth
    .filter((rule) => !existingIds.has(rule.id))
    .map((rule) => {
      const [y, m] = monthKey.split("-").map(Number);
      const day = String(Math.min(28, Math.max(1, rule.day_of_month))).padStart(2, "0");
      const occurredAt = `${y}-${String(m).padStart(2, "0")}-${day}T12:00:00-03:00`;

      return {
        user_id: userId,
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
    await supabase.from("expenses").insert(toInsert);
  }

  return typedRules;
}

export async function getUserCategories(supabase: SupabaseClient, userId: string): Promise<Category[]> {
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", userId)
    .eq("is_archived", false)
    .order("sort_order", { ascending: true });

  return (data ?? []) as Category[];
}
