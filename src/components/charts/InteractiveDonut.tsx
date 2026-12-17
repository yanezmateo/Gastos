"use client";

import React, { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { CategoryIcon } from "@/lib/category-icons";
import { formatMoney } from "@/lib/formatters";
import type { Currency } from "@/lib/types";

export interface DonutSlice {
  id: string;
  name: string;
  color: string;
  amount: number;
  count: number;
  slug?: string;
  icon?: string;
}

export function InteractiveDonut({
  slices,
  currency,
  salaryUYU,
}: {
  slices: DonutSlice[];
  currency: Currency;
  salaryUYU?: number;
}) {
  const maskId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = useMemo(
    () => slices.reduce((sum, s) => sum + s.amount, 0),
    [slices],
  );

  const activeSlice = useMemo(
    () => slices.find((s) => s.id === activeId) ?? null,
    [slices, activeId],
  );

  const size = 220;
  const center = size / 2;
  const radius = 82;
  const circumference = 2 * Math.PI * radius;

  const computedArcs = useMemo(() => {
    if (total <= 0) return [];
    let accumulated = 0;
    const gap = slices.length > 1 ? 1.5 : 0;
    return slices.map((slice) => {
      const ratio = slice.amount / total;
      const rawLength = ratio * circumference;
      const dashLength =
        slices.length > 1 ? Math.max(2, rawLength - gap) : circumference;
      const dashOffset = -accumulated * circumference;
      accumulated += ratio;
      return {
        ...slice,
        ratio,
        dashLength,
        dashOffset,
      };
    });
  }, [slices, total, circumference]);

  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="mb-3 h-28 w-28 rounded-full border-[14px] border-surface-subtle" />
        <p className="text-sm text-ink-muted">
          No hay gastos en {currency} registrados este mes.
        </p>
      </div>
    );
  }

  const centerAmount = activeSlice ? activeSlice.amount : total;
  const centerLabel = activeSlice ? activeSlice.name : `Total ${currency}`;
  const centerSub = activeSlice
    ? `${Math.round((activeSlice.amount / total) * 100)}% del mes`
    : currency === "UYU" && salaryUYU && salaryUYU > 0
      ? `${Math.round((total / salaryUYU) * 100)}% de tu sueldo`
      : `${slices.reduce((a, b) => a + b.count, 0)} movimientos`;

  return (
    <div className="flex flex-col items-center gap-6">
      {/* SVG Donut */}
      <div className="relative flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
        >
          <defs>
            <mask id={maskId}>
              <motion.circle
                key={currency}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="white"
                strokeWidth={44}
                strokeLinecap="butt"
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${circumference} ${circumference}` }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              />
            </mask>
          </defs>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#f5f5f7"
            strokeWidth={24}
          />
          <g mask={`url(#${maskId})`}>
            {computedArcs.map((arc) => {
              const isSelected = activeId === arc.id;
              const dimmed = activeId !== null && !isSelected;
              return (
                <motion.circle
                  key={arc.id}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeLinecap="butt"
                  strokeDasharray={`${arc.dashLength} ${circumference}`}
                  strokeDashoffset={arc.dashOffset}
                  initial={false}
                  animate={{
                    opacity: dimmed ? 0.28 : 1,
                    strokeWidth: isSelected ? 29 : 24,
                    scale: isSelected ? 1.03 : 1,
                  }}
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  style={{ transformOrigin: `${center}px ${center}px`, cursor: "pointer" }}
                  onClick={() => setActiveId(isSelected ? null : arc.id)}
                />
              );
            })}
          </g>
        </svg>

        <button
          type="button"
          onClick={() => setActiveId(null)}
          className="absolute inset-8 flex flex-col items-center justify-center rounded-full text-center outline-none"
        >
          <span className="max-w-[132px] truncate text-xs font-medium text-ink-muted">
            {centerLabel}
          </span>
          <span className="tabular-nums mt-0.5 text-[22px] font-normal tracking-[-0.02em] text-ink">
            {formatMoney(centerAmount, currency)}
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-ink-secondary">
            {centerSub}
          </span>
        </button>
      </div>

      {/* Lista interactiva */}
      <div className="w-full space-y-2">
        {computedArcs.map((arc) => {
          const isSelected = activeId === arc.id;
          const pct = Math.round(arc.ratio * 100);
          return (
            <motion.button
              key={arc.id}
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => setActiveId(isSelected ? null : arc.id)}
              className={`w-full rounded-[14px] border px-3.5 py-2.5 text-left transition-colors ${
                isSelected
                  ? "border-ink bg-surface-subtle"
                  : "border-border bg-surface hover:bg-surface-subtle/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-surface-subtle"
                    style={{ color: arc.color }}
                  >
                    <CategoryIcon
                      category={
                        arc.slug || arc.icon
                          ? { slug: arc.slug ?? "", icon: arc.icon ?? "", name: arc.name }
                          : { slug: "", icon: "", name: arc.name }
                      }
                      className="h-3.5 w-3.5"
                    />
                  </span>
                  <span className="truncate text-sm font-medium text-ink">
                    {arc.name}
                  </span>
                  <span className="text-xs text-ink-muted">({arc.count})</span>
                </div>
                <div className="flex shrink-0 items-baseline gap-2">
                  <span className="tabular-nums text-sm font-medium text-ink">
                    {formatMoney(arc.amount, currency)}
                  </span>
                  <span className="tabular-nums w-9 text-right text-xs text-ink-muted">
                    {pct}%
                  </span>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: arc.color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(3, pct)}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                />
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
