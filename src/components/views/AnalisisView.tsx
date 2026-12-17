"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { cardItemVariants, staggerContainerVariants } from "@/components/ui/MotionStagger";
import { InteractiveDonut, type DonutSlice } from "@/components/charts/InteractiveDonut";
import { formatMoney } from "@/lib/formatters";
import type { Currency } from "@/lib/types";

export function AnalisisView() {
  const { summary, loading } = useApp();
  const [currency, setCurrency] = useState<Currency>("UYU");

  const slices = useMemo<DonutSlice[]>(() => {
    if (!summary) return [];
    const catMap = new Map(summary.categories.map((c) => [c.id, c]));
    const totals = new Map<string, DonutSlice>();

    for (const exp of summary.expenses) {
      if (exp.entry_type === "income" || exp.currency !== currency) continue;
      const cat = exp.category_id ? catMap.get(exp.category_id) : null;
      const key = cat?.id ?? "uncategorized";
      const existing = totals.get(key) ?? {
        id: key,
        name: cat?.name ?? "Sin categorizar",
        color: cat?.color ?? "#191a17",
        slug: cat?.slug,
        icon: cat?.icon,
        amount: 0,
        count: 0,
      };
      existing.amount += Number(exp.amount);
      existing.count += 1;
      totals.set(key, existing);
    }

    return Array.from(totals.values()).sort((a, b) => b.amount - a.amount);
  }, [summary, currency]);

  const topMerchants = useMemo(() => {
    if (!summary) return [];
    const map = new Map<string, { name: string; amount: number; count: number }>();
    for (const exp of summary.expenses) {
      if (exp.entry_type === "income" || exp.currency !== currency) continue;
      const key = exp.merchant_clean.toLowerCase();
      const entry = map.get(key) ?? { name: exp.merchant_clean, amount: 0, count: 0 };
      entry.amount += Number(exp.amount);
      entry.count += 1;
      map.set(key, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [summary, currency]);

  const maxTrendValue = useMemo(() => {
    if (!summary) return 1;
    const vals = summary.trend6Months.map((p) => (currency === "USD" ? p.usd : p.uyu));
    return Math.max(1, ...vals);
  }, [summary, currency]);

  if (loading && !summary) {
    return <div className="h-80 animate-pulse rounded-[24px] bg-surface" />;
  }
  if (!summary) return null;

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Toggle UYU | USD */}
      <motion.div variants={cardItemVariants} className="flex items-center justify-between">
        <div>
          <h2 className="hidden text-[26px] font-normal tracking-[-0.02em] text-ink md:block">
            Análisis mensual
          </h2>
          <p className="text-xs text-ink-muted">
            Tocá cualquier porción de la torta para ver su detalle
          </p>
        </div>

        <div className="flex rounded-full border border-border bg-surface p-1">
          {(["UYU", "USD"] as const).map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => setCurrency(cur)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                currency === cur ? "bg-ink text-white" : "text-ink-muted"
              }`}
            >
              {cur === "UYU" ? "Pesos ($U)" : "Dólares (US$)"}
            </button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Torta interactiva */}
        <motion.section
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface p-5 md:p-6 lg:col-span-7"
        >
          <h3 className="mb-4 text-[17px] font-medium text-ink">
            Distribución por categoría ({currency})
          </h3>
          <InteractiveDonut
            slices={slices}
            currency={currency}
            salaryUYU={summary.totals.totalIncomeUYU ?? summary.salaryUYU}
          />
        </motion.section>

        {/* Columna derecha: Evolucion + Hormiga + Top comercios */}
        <motion.div
          variants={staggerContainerVariants}
          className="space-y-4 lg:col-span-5"
        >
          {/* Evolucion 6 meses */}
          <motion.section
            variants={cardItemVariants}
            className="rounded-[24px] border border-border bg-surface p-5"
          >
            <h3 className="mb-4 text-[17px] font-medium text-ink">
              Últimos 6 meses ({currency})
            </h3>
            <div className="grid grid-cols-6 items-end gap-2 pt-2">
              {summary.trend6Months.map((point) => {
                const value = currency === "USD" ? point.usd : point.uyu;
                const heightPct = Math.max(4, Math.round((value / maxTrendValue) * 100));
                const unnecPct =
                  currency === "UYU" && value > 0
                    ? Math.min(100, Math.round((point.unnecessaryUYU / value) * 100))
                    : 0;
                return (
                  <div key={point.monthKey} className="flex flex-col items-center gap-1.5">
                    <span className="tabular-nums text-[10px] text-ink-muted">
                      {value > 0
                        ? currency === "USD"
                          ? `${Math.round(value)}`
                          : `${Math.round(value / 1000)}k`
                        : "0"}
                    </span>
                    <div className="flex h-28 w-full max-w-[36px] items-end overflow-hidden rounded-[10px] bg-surface-subtle p-0.5">
                      <motion.div
                        initial={false}
                        animate={{ height: `${heightPct}%` }}
                        transition={{ type: "spring", stiffness: 260, damping: 28 }}
                        className="relative w-full overflow-hidden rounded-[8px] bg-ink"
                      >
                        {unnecPct > 0 && (
                          <div
                            className="absolute inset-x-0 bottom-0 bg-ember"
                            style={{ height: `${unnecPct}%` }}
                          />
                        )}
                      </motion.div>
                    </div>
                    <span className="text-[11px] font-medium text-ink-secondary">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
            {currency === "UYU" && (
              <div className="mt-3 flex items-center gap-4 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-ink" /> Total
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-ember" /> Innecesario
                </span>
              </div>
            )}
          </motion.section>

          {/* Indicador Innecesario */}
          {currency === "UYU" && (
            <motion.section
              variants={cardItemVariants}
              className="rounded-[24px] border border-border bg-surface p-5"
            >
              <div className="flex items-center gap-2 text-ember">
                <Sparkles className="h-4 w-4" />
                <h3 className="text-sm font-medium text-ink">
                  Foco en gastos hormiga (Innecesario)
                </h3>
              </div>
              <p className="tabular-nums mt-2 text-[26px] font-normal tracking-[-0.02em] text-ink">
                {formatMoney(summary.totals.unnecessaryUYU, "UYU")}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {summary.totals.unnecessaryCount} compras registradas este mes
                {summary.salaryUYU > 0
                  ? ` · representa ${Math.round((summary.totals.unnecessaryUYU / summary.salaryUYU) * 100)}% del sueldo`
                  : ""}
              </p>
            </motion.section>
          )}

          {/* Top Comercios */}
          <motion.section
            variants={cardItemVariants}
            className="rounded-[24px] border border-border bg-surface p-5"
          >
            <h3 className="mb-3 text-[17px] font-medium text-ink">
              Mayores consumos ({currency})
            </h3>
            {topMerchants.length === 0 ? (
              <p className="text-xs text-ink-muted">Sin datos en esta moneda todavía.</p>
            ) : (
              <div className="divide-y divide-border">
                {topMerchants.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-medium text-ink">{item.name}</p>
                      <p className="text-xs text-ink-muted">
                        {item.count} {item.count === 1 ? "vez" : "veces"}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 font-medium text-ink">
                      {formatMoney(item.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        </motion.div>
      </div>
    </motion.div>
  );
}
