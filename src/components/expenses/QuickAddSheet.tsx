"use client";

import React, { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { motion } from "motion/react";
import { Check, Trash2, X } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { CategoryIcon } from "@/lib/category-icons";
import type { Currency, EntryType } from "@/lib/types";

function toLocalInputDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d,]/g, "");
  if (!cleaned) return "";

  const commaIdx = cleaned.indexOf(",");
  const hasComma = commaIdx !== -1;
  const intRaw = (hasComma ? cleaned.slice(0, commaIdx) : cleaned).replace(/^0+(?=\d)/, "");
  const decRaw = hasComma ? cleaned.slice(commaIdx + 1).replace(/,/g, "").slice(0, 2) : "";

  const formattedInt = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (hasComma) {
    return `${formattedInt || "0"},${decRaw}`;
  }
  return formattedInt;
}

function formatNumberToInput(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  const fixed = Math.round(n * 100) / 100;
  const [intPart, decPart] = String(fixed).split(".");
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decPart ? `${formattedInt},${decPart}` : formattedInt;
}

function parseFormattedAmount(text: string): number {
  const normalized = text.replace(/\./g, "").replace(",", ".");
  return Number(normalized);
}

export function QuickAddSheet() {
  const { sheetOpen, closeSheet, editingExpense, summary, refresh } = useApp();
  const categories = summary?.categories ?? [];

  const [entryType, setEntryType] = useState<EntryType>("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("UYU");
  const [categoryId, setCategoryId] = useState<string>("");
  const [merchant, setMerchant] = useState("");
  const [notes, setNotes] = useState("");
  const [dateStr, setDateStr] = useState(() => toLocalInputDate());
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [keyboardInset, setKeyboardInset] = useState(0);
  const [maxSheetHeight, setMaxSheetHeight] = useState<number | null>(null);

  const keyboardOpen = keyboardInset > 80;

  useEffect(() => {
    if (!sheetOpen) {
      setKeyboardInset(0);
      setMaxSheetHeight(null);
      return;
    }

    const vv = window.visualViewport;
    if (!vv) return;

    let rafId = 0;
    const syncViewport = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const inset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
        setKeyboardInset(inset);
        setMaxSheetHeight(Math.max(320, Math.floor(window.innerHeight - Math.max(16, vv.offsetTop + 12))));
      });
    };

    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);

    return () => {
      cancelAnimationFrame(rafId);
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, [sheetOpen]);

  useEffect(() => {
    if (!sheetOpen) return;
    setErr(null);
    if (editingExpense) {
      setEntryType(editingExpense.entry_type === "income" ? "income" : "expense");
      setAmount(formatNumberToInput(editingExpense.amount));
      setCurrency(editingExpense.currency);
      setCategoryId(editingExpense.category_id ?? "");
      setMerchant(editingExpense.merchant_clean);
      setNotes(editingExpense.notes ?? "");
      setDateStr(toLocalInputDate(editingExpense.occurred_at));
    } else {
      setEntryType("expense");
      setAmount("");
      setCurrency("UYU");
      setCategoryId(categories[0]?.id ?? "");
      setMerchant("");
      setNotes("");
      setDateStr(toLocalInputDate());
    }
  }, [sheetOpen, editingExpense, categories]);

  function handleFieldFocus(e: React.FocusEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    window.setTimeout(() => {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 120);
  }

  function dismissKeyboard() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = parseFormattedAmount(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErr("Ingresá un monto mayor a 0");
      return;
    }

    setSaving(true);
    setErr(null);

    const occurredAt = `${dateStr}T12:00:00-03:00`;
    try {
      const url = editingExpense ? `/api/expenses/${editingExpense.id}` : "/api/expenses";
      const method = editingExpense ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          currency,
          entry_type: entryType,
          category_id: entryType === "income" ? null : categoryId || null,
          merchant_clean:
            merchant.trim() || (entryType === "income" ? "Ingreso extra" : "Gasto manual"),
          notes: notes.trim() || null,
          occurred_at: occurredAt,
        }),
      });

      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error || "No se pudo guardar");
      }

      dismissKeyboard();
      closeSheet();
      void refresh({ background: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingExpense) return;
    setSaving(true);
    try {
      await fetch(`/api/expenses/${editingExpense.id}`, { method: "DELETE" });
      dismissKeyboard();
      closeSheet();
      void refresh({ background: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer.Root
      open={sheetOpen}
      direction="bottom"
      repositionInputs={false}
      onOpenChange={(open) => {
        if (!open) {
          dismissKeyboard();
          closeSheet();
        }
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]" />
        <Drawer.Content
          style={{
            maxHeight: maxSheetHeight ? `${maxSheetHeight}px` : "92dvh",
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-lg touch-pan-y flex-col overflow-hidden overflow-x-hidden rounded-t-[28px] border-t border-border bg-surface outline-none transition-[max-height] duration-150 ease-out"
        >
          {/* Header fijo */}
          <div className="shrink-0 px-5 pb-3 pt-3">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border-strong" />
            <Drawer.Title className="sr-only">
              {editingExpense
                ? entryType === "income"
                  ? "Editar ingreso"
                  : "Editar gasto"
                : entryType === "income"
                  ? "Nuevo ingreso"
                  : "Nuevo gasto"}
            </Drawer.Title>

            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[19px] font-medium tracking-[-0.015em] text-ink">
                {editingExpense
                  ? entryType === "income"
                    ? "Editar ingreso"
                    : "Editar gasto"
                  : entryType === "income"
                    ? "Nuevo ingreso"
                    : "Nuevo gasto"}
              </h2>
              <div className="flex items-center gap-2">
                <div className="flex rounded-full bg-surface-subtle p-1">
                  {(["UYU", "USD"] as const).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setCurrency(cur)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        currency === cur
                          ? "bg-ink text-white"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {cur === "UYU" ? "$U" : "US$"}
                    </button>
                  ))}
                </div>
                {keyboardOpen && (
                  <button
                    type="button"
                    onClick={dismissKeyboard}
                    className="rounded-full bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ios-blue"
                  >
                    Listo
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeSheet}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-subtle text-ink-muted"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            {/* Cuerpo scrolleable */}
            <div className="min-h-0 flex-1 touch-pan-y space-y-3.5 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-3">
              {/* Selector Gasto | Ingreso */}
              <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-subtle p-1">
                {(
                  [
                    { value: "expense", label: "Gasto" },
                    { value: "income", label: "Ingreso" },
                  ] as const
                ).map((opt) => {
                  const active = entryType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setEntryType(opt.value)}
                      className={`rounded-full py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? opt.value === "income"
                            ? "bg-[#265c44] text-white"
                            : "bg-ink text-white"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Monto grande */}
              <div
                className={`rounded-[16px] px-4 py-3 transition-colors ${
                  entryType === "income" ? "bg-sage/25" : "bg-surface-subtle"
                }`}
              >
                <label className="block text-xs font-medium text-ink-muted">
                  {entryType === "income"
                    ? `Monto a ingresar (${currency})`
                    : `Monto (${currency})`}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`shrink-0 whitespace-nowrap text-[26px] font-normal leading-none ${
                      entryType === "income" ? "text-[#265c44]" : "text-ink-muted"
                    }`}
                  >
                    {entryType === "income" ? "+ " : ""}
                    {currency === "USD" ? "US$" : "$U"}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="next"
                    placeholder="0"
                    value={amount}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setAmount(formatAmountInput(e.target.value))}
                    className="tabular-nums min-w-0 flex-1 bg-transparent text-[26px] font-normal leading-none tracking-[-0.02em] text-ink outline-none placeholder:text-ink-muted/40"
                  />
                </div>
              </div>

              {/* Comercio / Concepto */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    {entryType === "income" ? "¿De dónde vino?" : "¿En qué se gastó?"}
                  </label>
                  <input
                    type="text"
                    enterKeyHint="done"
                    placeholder={
                      entryType === "income"
                        ? "Ej: Transferencia, Bono, Aguinaldo, Venta..."
                        : "Ej: Devoto, Alfajor, Café..."
                    }
                    value={merchant}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setMerchant(e.target.value)}
                    className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={dateStr}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="tabular-nums w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                  />
                </div>
              </div>

              {/* Chips de Categoría (solo para gastos) */}
              {entryType === "expense" && (
                <div>
                  <label className="mb-2 block text-xs font-medium text-ink-muted">
                    Categoría
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const selected = categoryId === cat.id;
                      return (
                        <motion.button
                          key={cat.id}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setCategoryId(cat.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            selected
                              ? "border-ink bg-ink text-white"
                              : "border-border bg-surface text-ink-secondary hover:bg-surface-subtle"
                          }`}
                        >
                          <span
                            className="shrink-0"
                            style={{ color: selected ? "#ffffff" : cat.color }}
                          >
                            <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                          </span>
                          {cat.name}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Nota opcional */}
              <div>
                <input
                  type="text"
                  enterKeyHint="done"
                  placeholder="Nota opcional..."
                  value={notes}
                  onFocus={handleFieldFocus}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-sm text-ink outline-none focus:border-ink"
                />
              </div>

              {err && (
                <p className="rounded-[12px] bg-ember/10 px-3 py-2 text-xs font-medium text-ember">
                  {err}
                </p>
              )}
            </div>

            {/* Footer fijo conectado sin espacio sobre el teclado */}
            <div
              style={{
                paddingBottom: keyboardOpen ? `${keyboardInset + 8}px` : undefined,
              }}
              className={`shrink-0 border-t border-border/70 bg-surface px-5 pt-3 ${
                keyboardOpen
                  ? ""
                  : "pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
              }`}
            >
              <div className="flex items-center gap-2">
                {editingExpense && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={saving}
                    onClick={handleDelete}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border text-ember hover:bg-ember/10"
                    aria-label="Eliminar gasto"
                  >
                    <Trash2 className="h-4 w-4" />
                  </motion.button>
                )}
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={saving}
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium text-white disabled:opacity-60 ${
                    entryType === "income" ? "bg-[#265c44]" : "bg-ink"
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {saving
                    ? "Guardando..."
                    : editingExpense
                      ? "Guardar cambios"
                      : entryType === "income"
                        ? "Guardar ingreso"
                        : "Guardar gasto"}
                </motion.button>
              </div>
            </div>
          </form>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
