"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentMonthKey, shiftMonthKey } from "@/lib/formatters";
import type { Expense, MonthSummaryPayload } from "@/lib/types";

interface AppContextValue {
  monthKey: string;
  setMonthKey: (mk: string) => void;
  stepMonth: (delta: number) => void;
  summary: MonthSummaryPayload | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  sheetOpen: boolean;
  editingExpense: Expense | null;
  openCreateSheet: () => void;
  openEditSheet: (expense: Expense) => void;
  closeSheet: () => void;
  assignCategory: (expenseId: string, categoryId: string | null) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [summary, setSummary] = useState<MonthSummaryPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const fetchSummary = useCallback(
    async (targetMonth: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/month-summary?month=${encodeURIComponent(targetMonth)}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (!res.ok) {
          throw new Error("No se pudieron cargar tus datos del mes");
        }
        const data = (await res.json()) as MonthSummaryPayload;
        setSummary(data);

        if (
          data.profile &&
          !data.profile.onboarding_completed &&
          pathname !== "/onboarding"
        ) {
          router.replace("/onboarding");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error inesperado");
      } finally {
        setLoading(false);
      }
    },
    [pathname, router],
  );

  useEffect(() => {
    void fetchSummary(monthKey);
  }, [fetchSummary, monthKey]);

  const refresh = useCallback(async () => {
    await fetchSummary(monthKey);
  }, [fetchSummary, monthKey]);

  const stepMonth = useCallback((delta: number) => {
    setMonthKey((prev) => shiftMonthKey(prev, delta));
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingExpense(null);
    setSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((expense: Expense) => {
    setEditingExpense(expense);
    setSheetOpen(true);
  }, []);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    setEditingExpense(null);
  }, []);

  const assignCategory = useCallback(
    async (expenseId: string, categoryId: string | null) => {
      // Actualizacion optimista inmediata
      setSummary((prev) => {
        if (!prev) return prev;
        const nextExpenses = prev.expenses.map((exp) =>
          exp.id === expenseId ? { ...exp, category_id: categoryId } : exp,
        );
        const unnecessaryIds = new Set(
          prev.categories.filter((c) => c.is_unnecessary).map((c) => c.id),
        );
        let unnecessaryUYU = 0;
        let unnecessaryCount = 0;
        let uncategorizedCount = 0;
        for (const e of nextExpenses) {
          if (!e.category_id) uncategorizedCount += 1;
          else if (unnecessaryIds.has(e.category_id)) {
            if (e.currency === "UYU") unnecessaryUYU += Number(e.amount);
            unnecessaryCount += 1;
          }
        }
        return {
          ...prev,
          expenses: nextExpenses,
          totals: {
            ...prev.totals,
            unnecessaryUYU,
            unnecessaryCount,
            uncategorizedCount,
          },
        };
      });

      await fetch(`/api/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category_id: categoryId, learn_merchant: true }),
      });

      await fetchSummary(monthKey);
    },
    [fetchSummary, monthKey],
  );

  return (
    <AppContext.Provider
      value={{
        monthKey,
        setMonthKey,
        stepMonth,
        summary,
        loading,
        error,
        refresh,
        sheetOpen,
        editingExpense,
        openCreateSheet,
        openEditSheet,
        closeSheet,
        assignCategory,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de AppProvider");
  return ctx;
}
