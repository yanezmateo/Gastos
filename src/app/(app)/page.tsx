"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, CreditCard, Repeat, Sparkles, Tag } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { formatMoney, formatShortDate } from "@/lib/formatters";

export default function InicioPage() {
  const { summary, loading, openEditSheet, assignCategory } = useApp();

  const catMap = useMemo(
    () => new Map((summary?.categories ?? []).map((c) => [c.id, c])),
    [summary],
  );

  const uncategorized = useMemo(
    () => (summary?.expenses ?? []).filter((e) => !e.category_id),
    [summary],
  );

  const recentExpenses = useMemo(
    () => (summary?.expenses ?? []).slice(0, 8),
    [summary],
  );

  if (loading && !summary) {
    return (
      <div className="space-y-3">
        <div className="h-44 animate-pulse rounded-[24px] bg-surface" />
        <div className="h-24 animate-pulse rounded-[24px] bg-surface" />
        <div className="h-52 animate-pulse rounded-[24px] bg-surface" />
      </div>
    );
  }

  if (!summary) return null;

  const { salaryUYU, totals } = summary;
  const pctUsed = salaryUYU > 0 ? Math.min(100, Math.round((totals.uyu / salaryUYU) * 100)) : 0;
  const highUsage = salaryUYU > 0 && totals.uyu / salaryUYU >= 0.9;
  const usdCount = summary.expenses.filter((e) => e.currency === "USD").length;

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-5">
      {/* Columna izquierda: Balance UYU + USD + Bandeja Apple Pay */}
      <div className="space-y-3 lg:col-span-7 lg:space-y-4">
        {/* Hero Balance Card UYU */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30 }}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">
              Disponible este mes (UYU)
            </span>
            <Link
              href="/ajustes"
              className="text-xs font-medium text-ios-blue hover:underline"
            >
              Editar sueldo
            </Link>
          </div>

          <p className="display-amount mt-2 text-ink">
            {formatMoney(totals.availableUYU, "UYU")}
          </p>

          {/* Barra de progreso del sueldo */}
          <div className="mt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: highUsage ? "#ff682c" : "#add2d1" }}
                initial={{ width: 0 }}
                animate={{ width: `${pctUsed}%` }}
                transition={{ type: "spring", stiffness: 220, damping: 26 }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
              <span className="tabular-nums">
                Sueldo: <strong className="font-medium text-ink">{formatMoney(salaryUYU, "UYU")}</strong>
              </span>
              <span className="tabular-nums">
                Gastado: <strong className="font-medium text-ink">{formatMoney(totals.uyu, "UYU")}</strong> ({pctUsed}%)
              </span>
            </div>
          </div>
        </motion.section>

        {/* Tarjeta separada USD */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30, delay: 0.04 }}
          className="bg-dusk-gradient flex items-center justify-between rounded-[24px] p-5 text-ink"
        >
          <div>
            <p className="text-xs font-medium text-ink/75">
              Gastos en dólares (totales separados)
            </p>
            <p className="tabular-nums mt-1 text-[28px] font-normal tracking-[-0.02em] text-ink">
              {formatMoney(totals.usd, "USD")}
            </p>
          </div>
          <div className="rounded-full bg-surface/75 px-3 py-1.5 text-xs font-medium text-ink">
            {usdCount} {usdCount === 1 ? "cargo" : "cargos"}
          </div>
        </motion.section>

        {/* Bandeja rápida Sin categorizar (Apple Pay nuevo) */}
        {uncategorized.length > 0 && (
          <motion.section
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-[24px] border border-ember/40 bg-surface p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-ember" />
                <h2 className="text-sm font-medium text-ink">
                  Pagos nuevos para categorizar ({uncategorized.length})
                </h2>
              </div>
            </div>
            <div className="space-y-3">
              {uncategorized.slice(0, 3).map((exp) => (
                <div key={exp.id} className="rounded-[16px] bg-surface-subtle p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink">
                      {exp.merchant_clean}
                    </span>
                    <span className="tabular-nums shrink-0 text-sm font-medium text-ink">
                      {formatMoney(exp.amount, exp.currency)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {summary.categories.map((cat) => (
                      <motion.button
                        key={cat.id}
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => assignCategory(exp.id, cat.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-ink"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </motion.button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        )}
      </div>

      {/* Columna derecha: Gastos hormiga + Últimos movimientos */}
      <div className="space-y-3 lg:col-span-5 lg:space-y-4">
        {/* Tarjeta Innecesario (gastos hormiga) */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30, delay: 0.08 }}
          className="flex items-center justify-between rounded-[24px] border border-border bg-surface p-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-ember/12 text-ember">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted">Gastos hormiga (Innecesario)</p>
              <p className="tabular-nums text-[22px] font-normal tracking-[-0.02em] text-ink">
                {formatMoney(totals.unnecessaryUYU, "UYU")}
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-secondary">
            {totals.unnecessaryCount} {totals.unnecessaryCount === 1 ? "compra" : "compras"}
          </span>
        </motion.section>

        {/* Últimos movimientos */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 30, delay: 0.1 }}
          className="rounded-[24px] border border-border bg-surface p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-medium tracking-[-0.015em] text-ink">
              Últimos movimientos
            </h2>
            <Link
              href="/movimientos"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-ios-blue hover:underline"
            >
              Ver planilla
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentExpenses.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              Todavía no hay gastos en este mes. Tocá <strong>+</strong> para cargar uno.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentExpenses.map((exp) => {
                const cat = exp.category_id ? catMap.get(exp.category_id) : null;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => openEditSheet(exp)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors active:bg-surface-subtle/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface-subtle"
                        style={{ color: cat?.color ?? "#ff682c" }}
                      >
                        {exp.source === "apple_pay" ? (
                          <CreditCard className="h-4 w-4" />
                        ) : exp.source === "recurring" ? (
                          <Repeat className="h-4 w-4" />
                        ) : (
                          <Tag className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {exp.merchant_clean}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {cat ? cat.name : "Sin categorizar"} · {formatShortDate(exp.occurred_at)}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-sm font-medium text-ink">
                      {formatMoney(exp.amount, exp.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}
