"use client";

import React, { useMemo } from "react";
import { motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, CreditCard, DollarSign, Repeat, Sparkles, Tag } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { cardItemVariants, staggerContainerVariants } from "@/components/ui/MotionStagger";
import { formatMoney, formatShortDate } from "@/lib/formatters";

export function InicioView() {
  const { summary, loading, openEditSheet, assignCategory, navigateTab } = useApp();

  const catMap = useMemo(
    () => new Map((summary?.categories ?? []).map((c) => [c.id, c])),
    [summary],
  );

  const uncategorized = useMemo(
    () => (summary?.expenses ?? []).filter((e) => e.entry_type !== "income" && !e.category_id),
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
        <div className="grid grid-cols-2 gap-3">
          <div className="h-28 animate-pulse rounded-[22px] bg-surface" />
          <div className="h-28 animate-pulse rounded-[22px] bg-surface" />
        </div>
        <div className="h-52 animate-pulse rounded-[24px] bg-surface" />
      </div>
    );
  }

  if (!summary) return null;

  const { salaryUYU, totals } = summary;
  const extraIncomeUYU = totals.extraIncomeUYU ?? 0;
  const extraIncomeUSD = totals.extraIncomeUSD ?? 0;
  const totalIncomeUYU = totals.totalIncomeUYU ?? salaryUYU + extraIncomeUYU;
  const pctUsed = totalIncomeUYU > 0 ? Math.min(100, Math.round((totals.uyu / totalIncomeUYU) * 100)) : 0;
  const highUsage = totalIncomeUYU > 0 && totals.uyu / totalIncomeUYU >= 0.9;
  const usdCount = summary.expenses.filter((e) => e.entry_type !== "income" && e.currency === "USD").length;

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-5"
    >
      {/* Columna izquierda: Hero Disponible + Par USD/Hormiga + Bandeja Apple Pay */}
      <motion.div
        variants={staggerContainerVariants}
        className="space-y-3 lg:col-span-7 lg:space-y-4"
      >
        {/* Hero Balance Card UYU */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">
              Disponible este mes (UYU)
            </span>
            <button
              type="button"
              onClick={() => navigateTab("/ajustes")}
              className="text-xs font-medium text-ios-blue hover:underline"
            >
              Editar sueldo
            </button>
          </div>

          <p className="display-amount mt-2 text-ink">
            {formatMoney(totals.availableUYU, "UYU")}
          </p>

          {/* Barra de progreso del sueldo */}
          <div className="mt-4">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: highUsage ? "#ff682c" : "#add2d1" }}
                initial={false}
                animate={{ width: `${pctUsed}%` }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between rounded-[12px] bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
              <span className="tabular-nums">
                Sueldo: <strong className="font-medium text-ink">{formatMoney(salaryUYU, "UYU")}</strong>
              </span>
              <span className="tabular-nums">
                Gastado: <strong className="font-medium text-ink">{formatMoney(totals.uyu, "UYU")}</strong> ({pctUsed}%)
              </span>
            </div>
            {(extraIncomeUYU > 0 || extraIncomeUSD > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {extraIncomeUYU > 0 && (
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-sage/30 px-2.5 py-1 text-[11px] font-medium text-[#265c44]">
                    + {formatMoney(extraIncomeUYU, "UYU")} extras
                  </span>
                )}
                {extraIncomeUSD > 0 && (
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-sage/30 px-2.5 py-1 text-[11px] font-medium text-[#265c44]">
                    + {formatMoney(extraIncomeUSD, "USD")} extras
                  </span>
                )}
              </div>
            )}
          </div>
        </motion.section>

        {/* Par secundario de igual jerarquia: En dolares + Gastos hormiga */}
        <div className="grid grid-cols-2 gap-3">
          <motion.section
            variants={cardItemVariants}
            className="flex flex-col justify-between gap-3 rounded-[22px] border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-sage/30 text-ink">
                <DollarSign className="h-4 w-4" />
              </div>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                USD
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">En dólares</p>
              <p className="tabular-nums mt-0.5 truncate text-[19px] font-normal tracking-[-0.02em] text-ink sm:text-[22px]">
                {formatMoney(totals.usd, "USD")}
              </p>
            </div>
            <p className="tabular-nums text-[11px] text-ink-muted">
              {usdCount} {usdCount === 1 ? "cargo" : "cargos"}
            </p>
          </motion.section>

          <motion.section
            variants={cardItemVariants}
            className="flex flex-col justify-between gap-3 rounded-[22px] border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-ember/12 text-ember">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                Innecesario
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">Gastos hormiga</p>
              <p className="tabular-nums mt-0.5 truncate text-[19px] font-normal tracking-[-0.02em] text-ink sm:text-[22px]">
                {formatMoney(totals.unnecessaryUYU, "UYU")}
              </p>
            </div>
            <p className="tabular-nums text-[11px] text-ink-muted">
              {totals.unnecessaryCount} {totals.unnecessaryCount === 1 ? "compra" : "compras"}
            </p>
          </motion.section>
        </div>

        {/* Bandeja rápida Sin categorizar (Apple Pay nuevo) */}
        {uncategorized.length > 0 && (
          <motion.section
            variants={cardItemVariants}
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
      </motion.div>

      {/* Columna derecha: Últimos movimientos */}
      <motion.div
        variants={staggerContainerVariants}
        className="space-y-3 lg:col-span-5 lg:space-y-4"
      >
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-medium tracking-[-0.015em] text-ink">
              Últimos movimientos
            </h2>
            <button
              type="button"
              onClick={() => navigateTab("/movimientos")}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-ios-blue hover:underline"
            >
              Ver planilla
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentExpenses.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              Todavía no hay gastos en este mes. Tocá <strong>+</strong> para cargar uno.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentExpenses.map((exp) => {
                const isIncome = exp.entry_type === "income";
                const cat = !isIncome && exp.category_id ? catMap.get(exp.category_id) : null;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => openEditSheet(exp)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors active:bg-surface-subtle/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${
                          isIncome ? "bg-sage/35 text-[#265c44]" : "bg-surface-subtle"
                        }`}
                        style={isIncome ? undefined : { color: cat?.color ?? "#ff682c" }}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : exp.source === "apple_pay" ? (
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
                          {isIncome
                            ? "Ingreso extra"
                            : cat
                              ? cat.name
                              : "Sin categorizar"}{" "}
                          · {formatShortDate(exp.occurred_at)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-sm font-medium ${
                        isIncome ? "text-[#265c44]" : "text-ink"
                      }`}
                    >
                      {isIncome ? `+ ${formatMoney(exp.amount, exp.currency)}` : formatMoney(exp.amount, exp.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      </motion.div>
    </motion.div>
  );
}
