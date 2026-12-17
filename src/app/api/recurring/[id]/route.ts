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
  };

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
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
