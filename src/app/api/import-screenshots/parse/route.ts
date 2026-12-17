import { NextResponse } from "next/server";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { cleanMerchantName, normalizeMerchant } from "@/lib/apple-pay-parser";
import { getCurrentMonthKey, isValidMonthKey, shiftMonthKey } from "@/lib/formatters";
import { getUserCategories } from "@/lib/recurring";

export const maxDuration = 120;

const MAX_IMAGES = 6;
const MAX_DATA_URL_LENGTH = 3_000_000;

const ExtractedExpenseSchema = z.object({
  date: z.string().describe("Fecha exacta del gasto en formato YYYY-MM-DD"),
  merchant_raw: z.string().describe("Texto original del comercio tal como aparece en la captura"),
  merchant_clean: z
    .string()
    .describe("Nombre limpio y legible del comercio (sin prefijos como MERPAGO*, MP*, POS, etc.)"),
  amount: z.number().positive().describe("Monto positivo como número decimal (ej: 1250.5)"),
  currency: z
    .enum(["UYU", "USD"])
    .describe("UYU para pesos uruguayos ($ / $U / UYU), USD para dólares (U$S / US$ / USD)"),
  category_slug: z
    .string()
    .nullable()
    .describe("Slug exacto de la categoría que mejor encaja, o null si no es claro"),
  notes: z.string().nullable().describe("Detalle breve opcional (ej: Cuota 2/6) o null"),
  confidence: z.enum(["high", "medium", "low"]),
});

const ExtractionResponseSchema = z.object({
  detected_month_start: z
    .string()
    .nullable()
    .describe("Inicio de mes detectado YYYY-MM-01 si aparece en la captura, o null"),
  expenses: z.array(ExtractedExpenseSchema),
});

function parseDataUrl(dataUrl: string): { mediaType: string; base64: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return { mediaType: match[1], base64: match[2] };
}

function getTodayUruguayDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Montevideo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function getLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Montevideo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return y && m && day ? `${y}-${m}-${day}` : iso.slice(0, 10);
}

function daysBetween(dateA: string, dateB: string): number {
  const a = Date.parse(`${dateA}T12:00:00Z`);
  const b = Date.parse(`${dateB}T12:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.abs(Math.round((a - b) / 86_400_000));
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
      images?: Array<{ dataUrl?: string }>;
      monthKey?: string;
    };

    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length === 0 || rawImages.length > MAX_IMAGES) {
      return NextResponse.json(
        { error: `Subí entre 1 y ${MAX_IMAGES} capturas por vez.` },
        { status: 400 },
      );
    }

    const parsedImages: Array<{ mediaType: string; base64: string }> = [];
    for (const img of rawImages) {
      if (!img?.dataUrl || typeof img.dataUrl !== "string" || img.dataUrl.length > MAX_DATA_URL_LENGTH) {
        return NextResponse.json(
          { error: "Una de las imágenes es inválida o demasiado pesada." },
          { status: 400 },
        );
      }
      const parsed = parseDataUrl(img.dataUrl);
      if (!parsed) {
        return NextResponse.json(
          { error: "Formato de imagen no soportado. Usá PNG o JPG." },
          { status: 400 },
        );
      }
      parsedImages.push(parsed);
    }

    const currentMonthKey = getCurrentMonthKey();
    const monthKey = isValidMonthKey(body.monthKey) ? body.monthKey : currentMonthKey;
    const prevMonth = shiftMonthKey(monthKey, -1);
    const nextMonth = shiftMonthKey(monthKey, 1);

    const [categories, rulesRes, existingRes] = await Promise.all([
      getUserCategories(supabase, user.id),
      supabase
        .from("merchant_rules")
        .select("normalized_merchant, display_name, category_id")
        .eq("user_id", user.id),
      supabase
        .from("expenses")
        .select("id, amount, currency, merchant_clean, normalized_merchant, occurred_at, month_key")
        .eq("user_id", user.id)
        .gte("month_key", prevMonth)
        .lte("month_key", nextMonth),
    ]);

    const apiKey = (
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      ""
    ).trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Falta configurar GOOGLE_GENERATIVE_AI_API_KEY en Vercel (Settings → Environment Variables).",
        },
        { status: 500 },
      );
    }

    const google = createGoogleGenerativeAI({ apiKey });
    const primaryModel = (process.env.GEMINI_MODEL || "gemini-4-hydrogen").trim();
    const candidateModels =
      primaryModel === "gemini-3.8-flash"
        ? [primaryModel]
        : [primaryModel, "gemini-3.8-flash"];

    const todayDate = getTodayUruguayDate();
    const categoryGuide = categories.map((c) => `- "${c.slug}": ${c.name}`).join("\n");

    const instructions = [
      "Sos un extractor financiero preciso para capturas de pantalla bancarias de Uruguay (especialmente Banco Itaú Uruguay: app móvil y web, tarjeta de crédito/débito y cuenta).",
      `Fecha de hoy en Uruguay: ${todayDate}. Mes objetivo activo: ${monthKey} (inicio de mes ${monthKey}).`,
      "Tu tarea es leer TODAS las capturas adjuntas y extraer únicamente los GASTOS / COMPRAS reales.",
      "",
      "Reglas estrictas:",
      "1. Encabezados de fecha y compras por día: detectá encabezados de sección como 'Hoy', 'Ayer', '17 dic', '15 de diciembre', '03/12', '03/12/2026', etc., y asignale la fecha YYYY-MM-DD correcta a CADA compra debajo de ese encabezado. Si solo dice día y mes (ej '12 dic' o '05/12'), inferí el año usando la fecha de hoy.",
      "2. Inicio de mes: si en la captura se ve el período o mes de los movimientos, devolvé detected_month_start como YYYY-MM-01; igual extraé todas las compras visibles con su fecha real YYYY-MM-DD (incluso si alguna es de otro mes).",
      "3. Montos y monedas de Uruguay: '1.250,50' -> 1250.5; '$ 450' / '$U 450' / '-$ 450' -> 450 en currency 'UYU'; 'U$S 14,99' / 'US$ 14.99' / 'USD 14,99' -> 14.99 en currency 'USD'. El monto siempre debe ser positivo.",
      "4. IGNORAR lo que NO es un gasto: ingresos/depósitos ('+ $ ...'), acreditación de sueldo, transferencias recibidas, 'Pago de tarjeta' / 'Pago tarjeta de crédito' / 'Pago resumen', devoluciones/anulaciones, saldos ('Saldo disponible', 'Total a pagar', 'Límite disponible') y totales parciales de cabecera.",
      "5. Comercios: conservá el texto exacto en merchant_raw y limpiá el nombre en merchant_clean (sin prefijos como MERPAGO*, MP*, POS, PAY*, SUMUP*, PEDIDOSYA* y con capitalización natural).",
      "6. Categorías disponibles del usuario (usá el slug exacto en category_slug, o null si no es claro):\n" + categoryGuide,
      "7. Si una compra aparece repetida entre dos capturas solapadas (mismo día, comercio y monto), incluila una sola vez.",
    ].join("\n");

    const messages = [
      {
        role: "user" as const,
        content: [
          {
            type: "text" as const,
            text: `Extraé los gastos de estas ${parsedImages.length} captura(s). Mes activo de referencia: ${monthKey}.`,
          },
          ...parsedImages.map((img) => ({
            type: "file" as const,
            mediaType: img.mediaType,
            data: img.base64,
          })),
        ],
      },
    ];

    let output: z.infer<typeof ExtractionResponseSchema> | undefined;
    let usedModel = primaryModel;
    let lastModelError: unknown = null;

    for (const modelId of candidateModels) {
      const startedAt = Date.now();
      try {
        const res = await generateText({
          model: google(modelId),
          output: Output.object({ schema: ExtractionResponseSchema }),
          instructions,
          messages,
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(45_000),
          providerOptions: {
            google: {
              thinkingConfig: { thinkingLevel: "low" as const },
              mediaResolution: "MEDIA_RESOLUTION_MEDIUM" as const,
            },
          },
        });
        output = res.output;
        usedModel = modelId;
        lastModelError = null;
        console.log("[import-screenshots/parse]", {
          modelId,
          ms: Date.now() - startedAt,
          count: res.output?.expenses?.length ?? 0,
        });
        break;
      } catch (err) {
        lastModelError = err;
        console.warn(`Gemini model ${modelId} failed after ${Date.now() - startedAt}ms, trying fallback if available:`, err);
      }
    }

    if (!output) {
      throw lastModelError instanceof Error
        ? lastModelError
        : new Error("No se obtuvo respuesta válida de Gemini");
    }

    const catBySlugOrName = new Map<string, string>();
    for (const c of categories) {
      catBySlugOrName.set(c.slug.toLowerCase(), c.id);
      catBySlugOrName.set(c.name.toLowerCase(), c.id);
    }

    const rulesByMerchant = new Map<
      string,
      { category_id: string; display_name: string | null }
    >();
    for (const r of rulesRes.data ?? []) {
      rulesByMerchant.set(r.normalized_merchant as string, {
        category_id: r.category_id as string,
        display_name: (r.display_name as string | null) ?? null,
      });
    }

    const existingExpenses = (existingRes.data ?? []).map((e) => ({
      amount: Math.round(Number(e.amount) * 100) / 100,
      currency: e.currency as "UYU" | "USD",
      normalized: (e.normalized_merchant as string | null) || normalizeMerchant(e.merchant_clean),
      date: getLocalDateKey(e.occurred_at as string),
    }));

    const seenInBatch = new Set<string>();
    const items: Array<{
      tempId: string;
      date: string;
      merchant_raw: string;
      merchant_clean: string;
      amount: number;
      currency: "UYU" | "USD";
      category_id: string | null;
      notes: string | null;
      confidence: "high" | "medium" | "low";
      isDuplicate: boolean;
      outsideMonth: boolean;
    }> = [];

    for (let idx = 0; idx < (output?.expenses ?? []).length; idx++) {
      const raw = output.expenses[idx];
      const amount = Math.round(Number(raw.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0) continue;

      const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : todayDate;
      const currency: "UYU" | "USD" = raw.currency === "USD" ? "USD" : "UYU";
      const merchantRaw = String(raw.merchant_raw || raw.merchant_clean || "Pago banco").trim();
      let merchantClean = cleanMerchantName(raw.merchant_clean || merchantRaw);
      const normalized = normalizeMerchant(merchantClean) || normalizeMerchant(merchantRaw);

      // Deduplicacion dentro del mismo lote de capturas solapadas
      const batchKey = `${date}|${amount}|${currency}|${normalized}`;
      if (seenInBatch.has(batchKey)) continue;
      seenInBatch.add(batchKey);

      // Resolver categoria por regla aprendida primero, sino por slug sugerido
      let categoryId: string | null = null;
      const rule = normalized ? rulesByMerchant.get(normalized) : undefined;
      if (rule) {
        categoryId = rule.category_id;
        if (rule.display_name) merchantClean = rule.display_name;
      } else if (raw.category_slug) {
        categoryId = catBySlugOrName.get(raw.category_slug.trim().toLowerCase()) ?? null;
      }

      const outsideMonth = `${date.slice(0, 7)}-01` !== monthKey;
      const isDuplicate = existingExpenses.some((ex) => {
        if (ex.currency !== currency || Math.abs(ex.amount - amount) > 0.01) return false;
        const diffDays = daysBetween(ex.date, date);
        if (diffDays > 1) return false;
        if (normalized && ex.normalized) {
          return (
            ex.normalized === normalized ||
            ex.normalized.includes(normalized) ||
            normalized.includes(ex.normalized) ||
            diffDays === 0
          );
        }
        return diffDays === 0;
      });

      items.push({
        tempId: `${idx}-${date}-${amount}`,
        date,
        merchant_raw: merchantRaw,
        merchant_clean: merchantClean,
        amount,
        currency,
        category_id: categoryId,
        notes: raw.notes ? String(raw.notes).trim() : null,
        confidence: raw.confidence ?? "medium",
        isDuplicate,
        outsideMonth,
      });
    }

    items.sort((a, b) => b.date.localeCompare(a.date));

    const duplicateCount = items.filter((i) => i.isDuplicate).length;
    const outsideMonthCount = items.filter((i) => i.outsideMonth).length;
    const readyCount = items.filter((i) => !i.isDuplicate && !i.outsideMonth).length;

    const detectedMonthStart =
      output?.detected_month_start && /^\d{4}-\d{2}-\d{2}$/.test(output.detected_month_start)
        ? `${output.detected_month_start.slice(0, 7)}-01`
        : null;

    return NextResponse.json({
      ok: true,
      model: usedModel,
      monthKey,
      detectedMonthStart,
      items,
      stats: {
        totalFound: items.length,
        readyCount,
        duplicateCount,
        outsideMonthCount,
      },
    });
  } catch (err) {
    console.error("Error parsing screenshots:", err);
    const detail = err instanceof Error ? err.message : "Error inesperado";
    return NextResponse.json(
      { ok: false, error: `No se pudieron analizar las capturas (${detail}).` },
      { status: 500 },
    );
  }
}
