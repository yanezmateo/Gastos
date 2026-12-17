"use client";

import React, { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { motion } from "motion/react";
import { Check, Trash2, X } from "lucide-react";
import { useApp } from "@/components/AppContext";
import type { Currency } from "@/lib/types";

function toLocalInputDate(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function QuickAddSheet() {
  const { sheetOpen, closeSheet, editingExpense, summary, refresh } = useApp();
  const categories = summary?.categories ?? [];

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("UYU");
  const [categoryId, setCategoryId] = useState<string>("");
  const [merchant, setMerchant] = useState("");
  const [notes, setNotes] = useState("");
  const [dateStr, setDateStr] = useState(() => toLocalInputDate());
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!sheetOpen) return;
    setErr(null);
    if (editingExpense) {
      setAmount(String(editingExpense.amount));
      setCurrency(editingExpense.currency);
      setCategoryId(editingExpense.category_id ?? "");
      setMerchant(editingExpense.merchant_clean);
      setNotes(editingExpense.notes ?? "");
      setDateStr(toLocalInputDate(editingExpense.occurred_at));
    } else {
      setAmount("");
      setCurrency("UYU");
      setCategoryId(categories[0]?.id ?? "");
      setMerchant("");
      setNotes("");
      setDateStr(toLocalInputDate());
    }
  }, [sheetOpen, editingExpense, categories]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount.replace(",", "."));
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
          category_id: categoryId || null,
          merchant_clean: merchant.trim() || "Gasto manual",
          notes: notes.trim() || null,
          occurred_at: occurredAt,
        }),
      });

      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error || "No se pudo guardar");
      }

      await refresh();
      closeSheet();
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
      await refresh();
      closeSheet();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer.Root open={sheetOpen} onOpenChange={(open) => !open && closeSheet()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] w-full max-w-lg rounded-t-[28px] border-t border-border bg-surface px-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))] pt-3 outline-none">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border-strong" />
          <Drawer.Title className="sr-only">
            {editingExpense ? "Editar gasto" : "Nuevo gasto"}
          </Drawer.Title>

          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[19px] font-medium tracking-[-0.015em] text-ink">
              {editingExpense ? "Editar gasto" : "Nuevo gasto"}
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

          <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pb-2">
            {/* Monto grande */}
            <div className="rounded-[16px] bg-surface-subtle px-4 py-3">
              <label className="block text-xs font-medium text-ink-muted">
                Monto ({currency})
              </label>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-normal text-ink-muted">
                  {currency === "USD" ? "US$" : "$U"}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus={!editingExpense}
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="tabular-nums w-full bg-transparent text-[36px] font-normal tracking-[-0.02em] text-ink outline-none placeholder:text-ink-muted/40"
                />
              </div>
            </div>

            {/* Comercio / Concepto */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  ¿En qué se gastó?
                </label>
                <input
                  type="text"
                  placeholder="Ej: Devoto, Alfajor, Café..."
                  value={merchant}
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
                  onChange={(e) => setDateStr(e.target.value)}
                  className="tabular-nums w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-ink outline-none focus:border-ink"
                />
              </div>
            </div>

            {/* Chips de Categoría */}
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
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Nota opcional */}
            <div>
              <input
                type="text"
                placeholder="Nota opcional..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-surface-subtle px-3.5 py-2.5 text-sm text-ink outline-none focus:border-ink"
              />
            </div>

            {err && (
              <p className="rounded-[12px] bg-ember/10 px-3 py-2 text-xs font-medium text-ember">
                {err}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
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
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-white disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                {saving ? "Guardando..." : editingExpense ? "Guardar cambios" : "Guardar gasto"}
              </motion.button>
            </div>
          </form>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
