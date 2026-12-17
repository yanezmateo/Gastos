"use client";

import React from "react";
import { motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Home,
  ListOrdered,
  PieChart,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { useApp, type AppTab } from "@/components/AppContext";
import { QuickAddSheet } from "@/components/expenses/QuickAddSheet";
import { LaunchSplash } from "@/components/ui/LaunchSplash";
import { InicioView } from "@/components/views/InicioView";
import { MovimientosView } from "@/components/views/MovimientosView";
import { AnalisisView } from "@/components/views/AnalisisView";
import { AjustesView } from "@/components/views/AjustesView";
import { formatMonthLabel } from "@/lib/formatters";

const NAV_ITEMS: ReadonlyArray<{
  href: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/movimientos", label: "Movimientos", icon: ListOrdered },
  { href: "/analisis", label: "Análisis", icon: PieChart },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

const PAGE_TITLES: Record<AppTab, string> = {
  "/": "Gastos",
  "/movimientos": "Movimientos",
  "/analisis": "Análisis",
  "/ajustes": "Ajustes",
};

export function AppShell({ children }: { children?: React.ReactNode }) {
  const { activeTab, navigateTab, monthKey, stepMonth, openCreateSheet } = useApp();
  const pageTitle = PAGE_TITLES[activeTab] ?? "Gastos";

  return (
    <div className="min-h-dvh bg-canvas text-ink md:flex">
      {/* Sidebar Desktop (>= md) */}
      <aside className="hidden md:flex md:w-[248px] md:shrink-0 md:flex-col md:border-r md:border-border md:bg-canvas md:px-4 md:py-6">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-ink text-white">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[17px] font-medium tracking-[-0.015em] text-ink">
              Gastos
            </p>
            <p className="text-xs text-ink-muted">UYU · USD</p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={openCreateSheet}
          className="mb-6 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-charcoal"
        >
          <Plus className="h-4 w-4" />
          Nuevo gasto
        </motion.button>

        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.href;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => navigateTab(item.href)}
                className={`relative flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? "border border-border bg-surface text-ink"
                    : "text-ink-muted hover:bg-surface/60 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Selector de mes en sidebar desktop */}
        <div className="mt-auto rounded-[16px] border border-border bg-surface p-3">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Mes activo
          </p>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-subtle"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="tabular-nums text-xs font-medium text-ink">
              {formatMonthLabel(monthKey)}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-subtle"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header movil sticky iOS frosted */}
        <header className="ios-frosted sticky top-0 z-30 border-b border-border/80 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top,0px))] md:hidden">
          <div className="mx-auto flex max-w-2xl items-center justify-between">
            <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">
              {pageTitle}
            </h1>
            <div className="flex items-center gap-1 rounded-full border border-border bg-surface px-1.5 py-1">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted active:bg-surface-subtle"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums min-w-[78px] text-center text-xs font-medium text-ink">
                {formatMonthLabel(monthKey, true)}
              </span>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted active:bg-surface-subtle"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-[calc(104px+env(safe-area-inset-bottom,0px))] pt-4 md:px-10 md:py-8">
          {activeTab === "/" && <InicioView />}
          {activeTab === "/movimientos" && <MovimientosView />}
          {activeTab === "/analisis" && <AnalisisView />}
          {activeTab === "/ajustes" && <AjustesView />}
          {children}
        </main>
      </div>

      {/* Barra de navegacion inferior flotante estilo iOS (Mobile) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-4 md:hidden">
        <nav className="ios-frosted shadow-floating-bar pointer-events-auto flex h-16 w-full max-w-md items-center gap-1 rounded-full px-2">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.href;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => navigateTab(item.href)}
                className="relative flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1"
              >
                {active && (
                  <motion.span
                    layoutId="ios-tab-pill"
                    transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.7 }}
                    className="absolute inset-0 rounded-full bg-ink/[0.09] ring-1 ring-ink/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-5 w-5 transition-colors ${
                    active ? "text-ink" : "text-ink-muted"
                  }`}
                />
                <span
                  className={`relative z-10 whitespace-nowrap text-[10px] font-medium ${
                    active ? "text-ink" : "text-ink-muted"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Boton central + */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={openCreateSheet}
            aria-label="Nuevo gasto"
            className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-white shadow-[0_4px_14px_rgba(25,26,23,0.22)]"
          >
            <Plus className="h-5 w-5" />
          </motion.button>

          {NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.href;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => navigateTab(item.href)}
                className="relative flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1"
              >
                {active && (
                  <motion.span
                    layoutId="ios-tab-pill"
                    transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.7 }}
                    className="absolute inset-0 rounded-full bg-ink/[0.09] ring-1 ring-ink/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-5 w-5 transition-colors ${
                    active ? "text-ink" : "text-ink-muted"
                  }`}
                />
                <span
                  className={`relative z-10 whitespace-nowrap text-[10px] font-medium ${
                    active ? "text-ink" : "text-ink-muted"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <QuickAddSheet />
      <LaunchSplash />
    </div>
  );
}
