"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, ImagePlus, Loader2, Sparkles, Upload, X } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatMonthLabel } from "@/lib/formatters";
import type { Currency } from "@/lib/types";

interface SelectedImage {
  id: string;
  name: string;
  dataUrl: string;
}

interface ParsedExpenseRow {
  tempId: string;
  checked: boolean;
  date: string;
  merchant_raw: string;
  merchant_clean: string;
  amountText: string;
  currency: Currency;
  category_id: string | null;
  notes: string | null;
  confidence: "high" | "medium" | "low";
  isDuplicate: boolean;
  outsideMonth: boolean;
}

interface ParseApiItem {
  tempId: string;
  date: string;
  merchant_raw: string;
  merchant_clean: string;
  amount: number;
  currency: Currency;
  category_id: string | null;
  notes: string | null;
  confidence: "high" | "medium" | "low";
  isDuplicate: boolean;
  outsideMonth: boolean;
}

const MAX_IMAGES = 6;

async function parseJsonResponse<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function getFallbackHttpError(status: number): string {
  if (status === 504) {
    return "El análisis tardó demasiado. Probá subiendo menos capturas a la vez (1 o 2).";
  }
  if (status === 413) {
    return "Las imágenes pesaban demasiado. Probá subiendo menos capturas juntas.";
  }
  return `El servidor respondió con un error inesperado (código ${status}).`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo leer la imagen"));
      el.src = objectUrl;
    });

    const maxWidth = 1200;
    const maxHeight = 2200;
    const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo procesar la imagen");
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ScreenshotImportCard() {
  const { summary, monthKey, refresh } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [images, setImages] = useState<SelectedImage[]>([]);
  const [onlyCurrentMonth, setOnlyCurrentMonth] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [committing, setCommitting] = useState(false);
  const [rows, setRows] = useState<ParsedExpenseRow[]>([]);
  const [detectedMonthStart, setDetectedMonthStart] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedCount = useMemo(() => rows.filter((r) => r.checked).length, [rows]);
  const duplicateCount = useMemo(() => rows.filter((r) => r.isDuplicate).length, [rows]);
  const outsideMonthCount = useMemo(() => rows.filter((r) => r.outsideMonth).length, [rows]);

  useEffect(() => {
    if (!analyzing) return;
    setProgress(12);
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return 90;
        const step = Math.max(1.5, (90 - prev) * 0.14);
        return Math.min(90, prev + step);
      });
    }, 400);
    return () => window.clearInterval(interval);
  }, [analyzing]);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const remainingSlots = Math.max(0, MAX_IMAGES - images.length);
    const toProcess = files.slice(0, remainingSlots);
    if (toProcess.length === 0) {
      setErrorMsg(`Podés subir hasta ${MAX_IMAGES} capturas por análisis.`);
      return;
    }

    try {
      const compressed = await Promise.all(
        toProcess.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}-${file.name}`,
          name: file.name,
          dataUrl: await compressImageToDataUrl(file),
        })),
      );
      setImages((prev) => [...prev, ...compressed].slice(0, MAX_IMAGES));
    } catch {
      setErrorMsg("No pudimos procesar alguna de las imágenes. Probá con JPG o PNG.");
    }
  }

  function removeImage(id: string) {
    setImages((prev) => prev.filter((img) => img.id !== id));
  }

  function handleToggleOnlyCurrentMonth(checked: boolean) {
    setOnlyCurrentMonth(checked);
    setRows((prev) =>
      prev.map((row) =>
        row.outsideMonth ? { ...row, checked: checked ? false : !row.isDuplicate } : row,
      ),
    );
  }

  async function handleAnalyze() {
    if (images.length === 0 || analyzing) return;
    setAnalyzing(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/import-screenshots/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey,
          images: images.map((img) => ({ dataUrl: img.dataUrl })),
        }),
      });

      const data = await parseJsonResponse<{
        ok?: boolean;
        error?: string;
        detectedMonthStart?: string | null;
        items?: ParseApiItem[];
      }>(res);

      if (!data) {
        throw new Error(getFallbackHttpError(res.status));
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudieron analizar las capturas.");
      }

      setProgress(100);
      const parsedItems = data.items ?? [];
      setDetectedMonthStart(data.detectedMonthStart ?? null);

      if (parsedItems.length === 0) {
        setRows([]);
        setErrorMsg("No detectamos compras o gastos en esas imágenes. Probá con otra captura.");
        return;
      }

      setRows(
        parsedItems.map((item) => ({
          tempId: item.tempId,
          checked: !item.isDuplicate && (!onlyCurrentMonth || !item.outsideMonth),
          date: item.date,
          merchant_raw: item.merchant_raw,
          merchant_clean: item.merchant_clean,
          amountText: String(item.amount),
          currency: item.currency,
          category_id: item.category_id,
          notes: item.notes,
          confidence: item.confidence,
          isDuplicate: item.isDuplicate,
          outsideMonth: item.outsideMonth,
        })),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error analizando capturas");
    } finally {
      setAnalyzing(false);
      setProgress(0);
    }
  }

  function updateRow(tempId: string, patch: Partial<ParsedExpenseRow>) {
    setRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)));
  }

  function selectValidOnly() {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        checked: !r.isDuplicate && (!onlyCurrentMonth || !r.outsideMonth),
      })),
    );
  }

  function unselectAll() {
    setRows((prev) => prev.map((r) => ({ ...r, checked: false })));
  }

  function resetAll() {
    setImages([]);
    setRows([]);
    setDetectedMonthStart(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleCommit() {
    const selected = rows.filter((r) => r.checked);
    if (selected.length === 0 || committing) return;

    setCommitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payloadItems = selected
        .map((r) => {
          const amount = Number(r.amountText.replace(",", "."));
          if (!Number.isFinite(amount) || amount <= 0) return null;
          return {
            date: r.date,
            amount,
            currency: r.currency,
            merchant_clean: r.merchant_clean.trim() || r.merchant_raw || "Gasto",
            merchant_raw: r.merchant_raw,
            category_id: r.category_id || null,
            notes: r.notes,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (payloadItems.length === 0) {
        setErrorMsg("Revisá que los gastos seleccionados tengan un monto mayor a 0.");
        return;
      }

      const res = await fetch("/api/import-screenshots/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payloadItems }),
      });

      const data = await parseJsonResponse<{
        ok?: boolean;
        insertedCount?: number;
        error?: string;
      }>(res);
      if (!data) {
        throw new Error(getFallbackHttpError(res.status));
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudieron guardar los gastos.");
      }

      const count = data.insertedCount ?? payloadItems.length;
      setImages([]);
      setRows([]);
      setDetectedMonthStart(null);
      setSuccessMsg(`¡Listo! Se cargaron ${count} ${count === 1 ? "gasto" : "gastos"}.`);
      await refresh({ background: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al importar");
    } finally {
      setCommitting(false);
    }
  }

  const categories = summary?.categories ?? [];

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-ivory text-ink">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[18px] font-medium text-ink">Importar capturas (Itaú / Banco)</h2>
            <p className="text-xs text-ink-muted">
              Subí fotos de tus movimientos para ponerte al día con el mes
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
          {formatMonthLabel(monthKey, true)}
        </span>
      </div>

      {/* Selector de imagenes */}
      <div className="mt-4 space-y-3 rounded-[16px] bg-surface-subtle p-3.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesSelected}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={analyzing || committing || images.length >= MAX_IMAGES}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-ink disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4" />
            Elegir capturas (hasta {MAX_IMAGES})
          </motion.button>

          {images.length > 0 && (
            <span className="tabular-nums text-xs text-ink-muted">
              {images.length} / {MAX_IMAGES} listas
            </span>
          )}
        </div>

        {images.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 pt-0.5">
            {images.map((img) => (
              <div
                key={img.id}
                className="relative h-20 w-16 shrink-0 overflow-hidden rounded-[10px] border border-border bg-surface"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.dataUrl}
                  alt={img.name}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(img.id)}
                  aria-label="Quitar captura"
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/80 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
          <input
            type="checkbox"
            checked={onlyCurrentMonth}
            onChange={(e) => handleToggleOnlyCurrentMonth(e.target.checked)}
            className="h-4 w-4 accent-ink"
          />
          Solo tildar gastos desde el 1° del mes
        </label>

        {images.length > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={analyzing || committing}
            onClick={handleAnalyze}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-xs font-medium text-white disabled:opacity-60"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analizando con Gemini 4...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Analizar capturas con IA
              </>
            )}
          </motion.button>
        )}

        {images.length > 0 && analyzing && (
          <div className="space-y-1.5 pt-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <motion.div
                className="h-full rounded-full bg-ink"
                initial={{ width: "8%" }}
                animate={{ width: `${Math.round(progress)}%` }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-ink-muted">
              <span>
                {progress < 35
                  ? "Subiendo capturas..."
                  : progress < 72
                    ? "Leyendo movimientos con Gemini 4..."
                    : "Organizando fechas y categorías..."}
              </span>
              <span className="tabular-nums font-medium text-ink">
                {Math.round(progress)}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Mensajes de estado */}
      {errorMsg && (
        <p className="mt-3 rounded-[12px] bg-ember/10 px-3.5 py-2 text-xs font-medium text-ember">
          {errorMsg}
        </p>
      )}
      {successMsg && (
        <p className="mt-3 rounded-[12px] bg-sage/35 px-3.5 py-2 text-xs font-medium text-ink">
          {successMsg}
        </p>
      )}

      {/* Vista previa editable antes de guardar */}
      {rows.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-surface-subtle px-2.5 py-1 font-medium text-ink">
              {rows.length} detectados
            </span>
            <span className="rounded-full bg-sage/35 px-2.5 py-1 font-medium text-ink">
              {selectedCount} seleccionados
            </span>
            {duplicateCount > 0 && (
              <span className="rounded-full bg-ember/12 px-2.5 py-1 font-medium text-ember">
                {duplicateCount} ya cargados
              </span>
            )}
            {outsideMonthCount > 0 && (
              <span className="rounded-full bg-surface-subtle px-2.5 py-1 font-medium text-ink-muted">
                {outsideMonthCount} de otro mes
              </span>
            )}
            {detectedMonthStart && (
              <span className="text-ink-muted">
                Mes detectado: {detectedMonthStart.slice(0, 7)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={selectValidOnly}
              className="font-medium text-ios-blue hover:underline"
            >
              Tildar válidos
            </button>
            <button
              type="button"
              onClick={unselectAll}
              className="font-medium text-ink-muted hover:text-ink"
            >
              Destildar todo
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="ml-auto font-medium text-ink-muted hover:text-ember"
            >
              Limpiar
            </button>
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
            {rows.map((row) => (
              <div
                key={row.tempId}
                className={`rounded-[16px] border p-3 transition-colors ${
                  row.checked
                    ? "border-border bg-surface-subtle/60"
                    : "border-border/60 bg-surface opacity-65"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) => updateRow(row.tempId, { checked: e.target.checked })}
                    className="h-4 w-4 shrink-0 accent-ink"
                  />
                  <input
                    type="text"
                    value={row.merchant_clean}
                    onChange={(e) => updateRow(row.tempId, { merchant_clean: e.target.value })}
                    className="min-w-0 flex-1 rounded-[8px] border border-border bg-surface px-2.5 py-1 text-sm font-medium text-ink outline-none focus:border-ink"
                  />
                  {row.isDuplicate && (
                    <span className="shrink-0 rounded-full bg-ember/12 px-2 py-0.5 text-[10px] font-medium text-ember">
                      Posible duplicado
                    </span>
                  )}
                  {!row.isDuplicate && row.outsideMonth && (
                    <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                      Otro mes
                    </span>
                  )}
                </div>

                {row.notes && (
                  <p className="mt-1 pl-6 text-[11px] text-ink-muted">{row.notes}</p>
                )}

                <div className="mt-2 grid grid-cols-12 gap-1.5 pl-6">
                  <input
                    type="date"
                    value={row.date}
                    onChange={(e) =>
                      updateRow(row.tempId, {
                        date: e.target.value,
                        outsideMonth: `${e.target.value.slice(0, 7)}-01` !== monthKey,
                      })
                    }
                    className="tabular-nums col-span-5 rounded-[8px] border border-border bg-surface px-2 py-1 text-xs text-ink outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateRow(row.tempId, {
                        currency: row.currency === "UYU" ? "USD" : "UYU",
                      })
                    }
                    className="col-span-2 rounded-[8px] border border-border bg-surface px-1.5 py-1 text-[11px] font-medium text-ink"
                  >
                    {row.currency}
                  </button>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.amountText}
                    onChange={(e) => updateRow(row.tempId, { amountText: e.target.value })}
                    className="tabular-nums col-span-5 rounded-[8px] border border-border bg-surface px-2 py-1 text-right text-xs font-medium text-ink outline-none"
                  />
                  <select
                    value={row.category_id ?? ""}
                    onChange={(e) =>
                      updateRow(row.tempId, { category_id: e.target.value || null })
                    }
                    className="col-span-12 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink outline-none"
                  >
                    <option value="">Sin categorizar</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={selectedCount === 0 || committing}
            onClick={handleCommit}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white disabled:opacity-50"
          >
            {committing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando...
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                Importar {selectedCount} {selectedCount === 1 ? "gasto" : "gastos"}
              </>
            )}
          </motion.button>
        </div>
      )}
    </div>
  );
}
