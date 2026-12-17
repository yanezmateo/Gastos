import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.json({ ok: false, error: "Missing Supabase config" }, { status: 500 });
  }

  const res = await fetch(`${url}/rest/v1/`, {
    headers: {
      apikey: key,
    },
    cache: "no-store",
  });

  return NextResponse.json({
    ok: res.ok,
    status: res.status,
    timestamp: new Date().toISOString(),
  });
}
