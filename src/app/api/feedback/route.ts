import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MAX_SCREENSHOTS = 3;
const MAX_DATA_URL_LENGTH = 2_000_000;

interface ScreenshotInput {
  name?: string;
  dataUrl?: string;
}

function parseDataUrl(dataUrl: string): { mime: string; ext: string; base64: string } | null {
  const match = /^data:(image\/([a-zA-Z0-9.+-]+));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
  return { mime: match[1], ext, base64: match[3] };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

    const body = (await request.json()) as {
      category?: string;
      message?: string;
      screenshots?: ScreenshotInput[];
    };

    const message = String(body.message ?? "").trim();
    if (!message) {
      return NextResponse.json(
        { ok: false, error: "Escribí un comentario antes de enviar." },
        { status: 400 },
      );
    }

    const category =
      body.category === "error" || body.category === "otro" ? body.category : "sugerencia";

    const rawScreenshots = Array.isArray(body.screenshots)
      ? body.screenshots.slice(0, MAX_SCREENSHOTS)
      : [];

    const validScreenshots: Array<{ name: string; dataUrl: string; base64: string }> = [];
    for (let i = 0; i < rawScreenshots.length; i++) {
      const s = rawScreenshots[i];
      if (!s?.dataUrl || typeof s.dataUrl !== "string" || s.dataUrl.length > MAX_DATA_URL_LENGTH) {
        continue;
      }
      const parsed = parseDataUrl(s.dataUrl);
      if (!parsed) continue;
      validScreenshots.push({
        name: s.name ? String(s.name).slice(0, 80) : `captura-${i + 1}.${parsed.ext}`,
        dataUrl: s.dataUrl,
        base64: parsed.base64,
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("user_id", user.id)
      .maybeSingle();

    const userName = (profile?.display_name as string | null) ?? null;

    const { data: inserted, error: insertError } = await supabase
      .from("app_feedback")
      .insert({
        user_id: user.id,
        user_email: user.email ?? null,
        user_name: userName,
        category,
        message,
        screenshots: validScreenshots.map((s) => ({ name: s.name, dataUrl: s.dataUrl })),
        emailed: false,
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Error inserting app_feedback:", insertError);
      return NextResponse.json(
        { ok: false, error: insertError.message },
        { status: 400 },
      );
    }

    let emailed = false;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      try {
        const toEmail = process.env.FEEDBACK_TO_EMAIL?.trim() || "yanezmateo2005@gmail.com";
        const fromEmail =
          process.env.FEEDBACK_FROM_EMAIL?.trim() || "Gastos App <onboarding@resend.dev>";

        const nowUyu = new Intl.DateTimeFormat("es-UY", {
          timeZone: "America/Montevideo",
          dateStyle: "short",
          timeStyle: "short",
        }).format(new Date());

        const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #191a17; max-width: 560px;">
            <h2 style="margin-bottom: 8px;">Nuevo comentario en Gastos (${escapeHtml(category)})</h2>
            <p style="color: #4d4d4d; font-size: 13px; margin-top: 0;">
              <strong>Usuario:</strong> ${escapeHtml(userName || "Sin nombre")} (${escapeHtml(user.email || "sin email")})<br />
              <strong>Fecha:</strong> ${escapeHtml(nowUyu)}<br />
              <strong>Capturas adjuntas:</strong> ${validScreenshots.length}
            </p>
            <div style="background: #f5f5f7; border-radius: 12px; padding: 14px; white-space: pre-wrap; font-size: 14px;">${escapeHtml(message)}</div>
          </div>
        `;

        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [toEmail],
            subject: `[Gastos] ${category.toUpperCase()} de ${userName || user.email || "Usuario"}`,
            html,
            attachments: validScreenshots.map((s) => ({
              filename: s.name,
              content: s.base64,
            })),
          }),
        });

        if (resendRes.ok) {
          emailed = true;
          await supabase
            .from("app_feedback")
            .update({ emailed: true })
            .eq("id", inserted.id);
        } else {
          const errText = await resendRes.text();
          console.error("Resend API error:", resendRes.status, errText);
        }
      } catch (mailErr) {
        console.error("Failed sending feedback email:", mailErr);
      }
    }

    return NextResponse.json(
      { ok: true, id: inserted.id, emailed },
      { status: 201 },
    );
  } catch (err) {
    console.error("Unexpected error in /api/feedback:", err);
    return NextResponse.json(
      { ok: false, error: "No se pudo enviar el comentario." },
      { status: 500 },
    );
  }
}
