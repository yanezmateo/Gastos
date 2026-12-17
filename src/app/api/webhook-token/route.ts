import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { data } = await supabase
    .from("webhook_tokens")
    .select("id, label, token_prefix, last_used_at, created_at")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

  return NextResponse.json({ tokens: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let label = "iPhone Principal";
  try {
    const body = (await request.json()) as { label?: string };
    if (body.label?.trim()) label = body.label.trim();
  } catch {
    // body opcional
  }

  const rawToken = `gastos_${randomBytes(24).toString("hex")}`;
  const tokenHash = createHash("sha256").update(rawToken, "utf8").digest("hex");
  const tokenPrefix = rawToken.slice(0, 14);

  // Revocar tokens anteriores del usuario
  await supabase
    .from("webhook_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("revoked_at", null);

  const { data, error } = await supabase
    .from("webhook_tokens")
    .insert({
      user_id: user.id,
      label,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
    })
    .select("id, label, token_prefix, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ token: rawToken, meta: data }, { status: 201 });
}
