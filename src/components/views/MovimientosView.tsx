"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownLeft, ChevronDown, Download, Pencil, Repeat, Search } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { cardItemVariants, staggerContainerVariants } from "@/components/ui/MotionStagger";
import { CategoryIcon } from "@/lib/category-icons";
import { exportMonthToXlsx } from "@/lib/export-xlsx";
import {
  formatDayHeader,
  formatMoney,
  formatShortDate,
  formatTime,
} from "@/lib/formatters";
import type { Expense } from "@/lib/types";

const SOURCE_LABELS: Record<string, string> = {
  apple_pay: "Apple Pay",
  recurring: "Fijo / Suscripción",
  manual: "Manual",
};

export function MovimientosView() {
  const { summary, monthKey, loading, openEditSheet, assignCategory } = useApp();

  const [query, setQuery] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState<"ALL" | "UYU" | "USD">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [fixedOpen, setFixedOpen] = useState(false);

  const catMap = useMemo(
    () => new Map((summary?.categories ?? []).map((c) => [c.id, c])),
    [summary],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (summary?.expenses ?? []).filter((exp) => {
      const isIncome = exp.entry_type === "income";
      if (currencyFilter !== "ALL" && exp.currency !== currencyFilter) return false;
      if (sourceFilter === "income") {
        if (!isIncome) return false;
      } else if (sourceFilter !== "ALL" && exp.source !== sourceFilter) {
        return false;
      }
      if (categoryFilter === "UNCATEGORIZED" && (isIncome || exp.category_id !== null)) {
        return false;
      }
      if (
        categoryFilter !== "ALL" &&
        categoryFilter !== "UNCATEGORIZED" &&
        (isIncome || exp.category_id !== categoryFilter)
      ) {
        return false;
      }
      if (q) {
        const catName = isIncome
          ? "ingreso extra"
          : exp.category_id
            ? (catMap.get(exp.category_id)?.name ?? "")
            : "sin categorizar";
        const hay = `${exp.merchant_clean} ${exp.notes ?? ""} ${catName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [summary, query, currencyFilter, categoryFilter, sourceFilter, catMap]);

  const { fixedExpenses, regularExpenses, fixedTotals } = useMemo(() => {
    const fixed: Expense[] = [];
    const regular: Expense[] = [];
    let uyu = 0;
    let usd = 0;

    for (const item of filtered) {
      if (item.source === "recurring" && item.entry_type !== "income") {
        fixed.push(item);
        if (item.currency === "USD") usd += Number(item.amount);
        else uyu += Number(item.amount);
      } else {
        regular.push(item);
      }
    }

    return {
      fixedExpenses: fixed,
      regularExpenses: regular,
      fixedTotals: { uyu, usd },
    };
  }, [filtered]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ label: string; items: Expense[] }> = [];
    for (const item of regularExpenses) {
      const label = formatDayHeader(item.occurred_at);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [regularExpenses]);

  const filteredTotals = useMemo(() => {
    let uyu = 0;
    let usd = 0;
    let incomeUYU = 0;
    let incomeUSD = 0;
    for (const item of filtered) {
      if (item.entry_type === "income") {
        if (item.currency === "USD") incomeUSD += Number(item.amount);
        else incomeUYU += Number(item.amount);
      } else {
        if (item.currency === "USD") usd += Number(item.amount);
        else uyu += Number(item.amount);
      }
    }
    return { uyu, usd, incomeUYU, incomeUSD };
  }, [filtered]);

  if (loading && !summary) {
    return <div className="h-72 animate-pulse rounded-[24px] bg-surface" />;
  }
  if (!summary) return null;

  const isFixedExpanded =
    fixedOpen || (fixedExpenses.length > 0 && regularExpenses.length === 0);

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Barra superior: busqueda, filtros y exportar Excel */}
      <motion.section
        variants={cardItemVariants}
        className="rounded-[24px] border border-border bg-surface p-4 md:p-5"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              placeholder="Buscar comercio, nota o categoría..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-[12px] border border-border bg-surface-subtle py-2.5 pl-10 pr-3.5 text-ink outline-none focus:border-ink"
            />
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() =>
              exportMonthToXlsx({
                monthKey,
                salaryUYU: summary.salaryUYU,
                expenses: summary.expenses,
                categories: summary.categories,
              })
            }
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-4 text-xs font-medium text-white hover:bg-charcoal"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar mes (.xlsx)
          </motion.button>
        </div>

        {/* Filtros compactos */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-surface-subtle p-1">
            {(["ALL", "UYU", "USD"] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrencyFilter(cur)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  currencyFilter === cur ? "bg-ink text-white" : "text-ink-muted"
                }`}
              >
                {cur === "ALL" ? "Todas" : cur}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-full border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink outline-none"
          >
            <option value="ALL">Todas las categorías</option>
            <option value="UNCATEGORIZED">Sin categorizar</option>
            {summary.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => {
              const next = e.target.value;
              setSourceFilter(next);
              if (next === "recurring") {
                setFixedOpen(true);
              }
            }}
            className="rounded-full border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink outline-none"
          >
            <option value="ALL">Todos los orígenes</option>
            <option value="apple_pay">Apple Pay</option>
            <option value="recurring">Fijo / Suscripción</option>
            <option value="manual">Manual</option>
            <option value="income">Ingresos extra</option>
          </select>

          <div className="ml-auto flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span className="tabular-nums">
              {filtered.length} mov. · <strong className="text-ink">{formatMoney(filteredTotals.uyu, "UYU")}</strong>
            </span>
            {filteredTotals.usd > 0 && (
              <span className="tabular-nums font-medium text-ink">
                {formatMoney(filteredTotals.usd, "USD")}
              </span>
            )}
            {filteredTotals.incomeUYU > 0 && (
              <span className="tabular-nums font-medium text-[#265c44]">
                + {formatMoney(filteredTotals.incomeUYU, "UYU")}
              </span>
            )}
            {filteredTotals.incomeUSD > 0 && (
              <span className="tabular-nums font-medium text-[#265c44]">
                + {formatMoney(filteredTotals.incomeUSD, "USD")}
              </span>
            )}
          </div>
        </div>
      </motion.section>

      {filtered.length === 0 ? (
        <motion.div
          variants={cardItemVariants}
          className="rounded-[24px] border border-border bg-surface px-6 py-12 text-center text-sm text-ink-muted"
        >
          No hay movimientos que coincidan con esos filtros.
        </motion.div>
      ) : (
        <>
          {fixedExpenses.length > 0 && (
            <motion.section
              variants={cardItemVariants}
              className="overflow-hidden rounded-[20px] border border-border bg-surface md:rounded-[24px]"
            >
              <button
                type="button"
                onClick={() => setFixedOpen((prev) => !prev)}
                aria-expanded={isFixedExpanded}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/50 md:px-5 md:py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface-subtle text-ink">
                    <Repeat className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink">Fijos</span>
                      <span className="tabular-nums rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {fixedExpenses.length}
                      </span>
                    </div>
                    <p className="truncate text-xs text-ink-muted">
                      Gastos fijos y suscripciones del mes
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <div className="flex flex-col items-end">
                    {fixedTotals.uyu > 0 && (
                      <span className="tabular-nums text-sm font-medium text-[#b3483b]">
                        - {formatMoney(fixedTotals.uyu, "UYU")}
                      </span>
                    )}
                    {fixedTotals.usd > 0 && (
                      <span
                        className={`tabular-nums font-medium text-[#b3483b] ${
                          fixedTotals.uyu > 0 ? "text-xs" : "text-sm"
                        }`}
                      >
                        - {formatMoney(fixedTotals.usd, "USD")}
                      </span>
                    )}
                  </div>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-ink-muted transition-transform duration-200 ${
                      isFixedExpanded ? "rotate-180" : ""
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isFixedExpanded ? (
                  <motion.div
                    key="fixed-expenses-list"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden border-t border-border"
                  >
                    <div className="divide-y divide-border px-4 md:px-5">
                      {fixedExpenses.map((exp) => {
                        const cat = exp.category_id ? catMap.get(exp.category_id) : null;
                        return (
                          <button
                            key={exp.id}
                            type="button"
                            onClick={() => openEditSheet(exp)}
                            className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-surface-subtle/40 active:bg-surface-subtle/60"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-surface-subtle"
                                style={{ color: cat?.color ?? "#ff682c" }}
                              >
                                <CategoryIcon category={cat} className="h-4 w-4" />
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
                            <span className="tabular-nums shrink-0 text-sm font-medium text-[#b3483b]">
                              - {formatMoney(exp.amount, exp.currency)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.section>
          )}

          {regularExpenses.length > 0 && (
            <>
              {/* Vista Mobile: cajitas agrupadas por día */}
              <div className="space-y-3 md:hidden">
            {groupedByDay.map((group) => (
              <motion.div
                key={group.label}
                variants={cardItemVariants}
                className="rounded-[20px] border border-border bg-surface px-4 py-3"
              >
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">
                  {group.label}
                </p>
                <div className="divide-y divide-border">
                  {group.items.map((exp) => {
                    const isIncome = exp.entry_type === "income";
                    const cat = !isIncome && exp.category_id ? catMap.get(exp.category_id) : null;
                    return (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => openEditSheet(exp)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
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
                            ) : (
                              <CategoryIcon category={cat} className="h-4 w-4" />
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
                              · {formatTime(exp.occurred_at)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`tabular-nums shrink-0 text-sm font-medium ${
                            isIncome ? "text-[#265c44]" : "text-[#b3483b]"
                          }`}
                        >
                          {isIncome
                            ? `+ ${formatMoney(exp.amount, exp.currency)}`
                            : `- ${formatMoney(exp.amount, exp.currency)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Vista Desktop (PC): planilla contable amplia */}
          <motion.div
            variants={cardItemVariants}
            className="hidden overflow-hidden rounded-[24px] border border-border bg-surface md:block"
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle/60 text-xs font-medium text-ink-muted">
                    <th className="px-5 py-3.5">Fecha</th>
                    <th className="px-4 py-3.5">Comercio / Descripción</th>
                    <th className="px-4 py-3.5">Categoría</th>
                    <th className="px-4 py-3.5">Origen</th>
                    <th className="px-4 py-3.5">Moneda</th>
                    <th className="px-5 py-3.5 text-right">Monto</th>
                    <th className="px-4 py-3.5 text-right">Editar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {regularExpenses.map((exp) => {
                    const isIncome = exp.entry_type === "income";
                    const cat = !isIncome && exp.category_id ? catMap.get(exp.category_id) : null;
                    return (
                      <tr
                        key={exp.id}
                        className="transition-colors hover:bg-surface-subtle/45"
                      >
                        <td className="tabular-nums whitespace-nowrap px-5 py-3 text-xs text-ink-secondary">
                          {formatShortDate(exp.occurred_at)}{" "}
                          <span className="text-ink-muted">{formatTime(exp.occurred_at)}</span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{exp.merchant_clean}</p>
                          {exp.notes && (
                            <p className="text-xs text-ink-muted">{exp.notes}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isIncome ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage/35 px-2.5 py-1 text-xs font-medium text-[#265c44]">
                              <ArrowDownLeft className="h-3 w-3" />
                              Ingreso extra
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-surface-subtle"
                                style={{ color: cat?.color ?? "#ff682c" }}
                              >
                                <CategoryIcon category={cat} className="h-3.5 w-3.5" />
                              </span>
                              <select
                                value={exp.category_id ?? ""}
                                onChange={(e) => assignCategory(exp.id, e.target.value || null)}
                                className="rounded-[8px] border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink outline-none focus:border-ink"
                              >
                                <option value="">Sin categorizar</option>
                                {summary.categories.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted">
                          {isIncome ? "Ingreso" : SOURCE_LABELS[exp.source] ?? exp.source}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              exp.currency === "USD"
                                ? "bg-dusk/50 text-ink"
                                : "bg-surface-subtle text-ink-secondary"
                            }`}
                          >
                            {exp.currency}
                          </span>
                        </td>
                        <td
                          className={`tabular-nums whitespace-nowrap px-5 py-3 text-right font-medium ${
                            isIncome ? "text-[#265c44]" : "text-[#b3483b]"
                          }`}
                        >
                          {isIncome
                            ? `+ ${formatMoney(exp.amount, exp.currency)}`
                            : `- ${formatMoney(exp.amount, exp.currency)}`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditSheet(exp)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink"
                            aria-label="Editar movimiento"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
            </>
          )}
        </>
      )}
    </motion.div>
  );
}
