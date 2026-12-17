"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentMonthKey, shiftMonthKey } from "@/lib/formatters";
import type { Expense, MonthSummaryPayload } from "@/lib/types";

export type AppTab = "/" | "/movimientos" | "/analisis" | "/ajustes";

export interface TokenMeta {
  id: string;
  label: string;
  token_prefix: string;
  last_used_at: string | null;
  created_at: string;
}

const VALID_TABS: readonly AppTab[] = ["/", "/movimientos", "/analisis", "/ajustes"];
const CACHE_PREFIX = "gastos_summary_cache_v1:";
const REVALIDATE_INTERVAL_MS = 10_000;

function normalizeTab(path: string | null): AppTab {
  if (path && (VALID_TABS as readonly string[]).includes(path)) {
    return path as AppTab;
  }
  return "/";
}

function readLocalCache(mk: string): MonthSummaryPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${mk}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MonthSummaryPayload;
    if (!parsed || parsed.monthKey !== mk) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(mk: string, payload: MonthSummaryPayload) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${mk}`, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota o modo privado de Safari
  }
}

function clearLocalCache() {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keysToRemove.push(k);
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignorar en modo privado
  }
}

interface AppContextValue {
  activeTab: AppTab;
  navigateTab: (tab: AppTab) => void;
  monthKey: string;
  setMonthKey: (mk: string) => void;
  stepMonth: (delta: number) => void;
  summary: MonthSummaryPayload | null;
  loading: boolean;
  error: string | null;
  refresh: (opts?: { background?: boolean }) => Promise<void>;
  clearCache: () => void;
  sheetOpen: boolean;
  editingExpense: Expense | null;
  openCreateSheet: () => void;
  openEditSheet: (expense: Expense) => void;
  closeSheet: () => void;
  assignCategory: (expenseId: string, categoryId: string | null) => Promise<void>;
  tokenMeta: TokenMeta[];
  tokenMetaLoaded: boolean;
  setTokenMeta: React.Dispatch<React.SetStateAction<TokenMeta[]>>;
  loadTokenMeta: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [activeTab, setActiveTab] = useState<AppTab>(() => normalizeTab(pathname));
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [summary, setSummary] = useState<MonthSummaryPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [tokenMeta, setTokenMeta] = useState<TokenMeta[]>([]);
  const [tokenMetaLoaded, setTokenMetaLoaded] = useState(false);

  const cacheRef = useRef<Map<string, MonthSummaryPayload>>(new Map());
  const lastSyncedAtRef = useRef<number>(0);
  const requestSeqRef = useRef<number>(0);
  const pathnameRef = useRef<string | null>(pathname);
  const summaryRef = useRef<MonthSummaryPayload | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    summaryRef.current = summary;
  }, [summary]);

  // Sincronizar boton Atras / gesto iOS con el estado activeTab
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(normalizeTab(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      if (window.location.pathname !== tab) {
        window.history.pushState(null, "", tab);
      }
      window.scrollTo({ top: 0 });
    }
  }, []);

  const clearCache = useCallback(() => {
    cacheRef.current.clear();
    clearLocalCache();
    setSummary(null);
    setTokenMeta([]);
    setTokenMetaLoaded(false);
    lastSyncedAtRef.current = 0;
  }, []);

  const fetchSummary = useCallback(
    async (targetMonth: string, opts?: { background?: boolean }) => {
      const background = opts?.background ?? false;
      const seq = ++requestSeqRef.current;

      if (!background) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetch(`/api/month-summary?month=${encodeURIComponent(targetMonth)}`, {
          cache: "no-store",
        });
        if (seq !== requestSeqRef.current) return;

        if (res.status === 401) {
          clearCache();
          router.replace("/login");
          return;
        }
        if (!res.ok) {
          throw new Error("No se pudieron cargar tus datos del mes");
        }

        const data = (await res.json()) as MonthSummaryPayload;
        if (seq !== requestSeqRef.current) return;

        cacheRef.current.set(targetMonth, data);
        writeLocalCache(targetMonth, data);
        lastSyncedAtRef.current = Date.now();
        setSummary(data);

        const currentPath =
          typeof window !== "undefined" ? window.location.pathname : pathnameRef.current;
        if (
          data.profile &&
          !data.profile.onboarding_completed &&
          currentPath !== "/onboarding"
        ) {
          router.replace("/onboarding");
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        if (!background || !summaryRef.current) {
          setError(err instanceof Error ? err.message : "Error inesperado");
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [clearCache, router],
  );

  // Carga inicial y cambio de mes con cache instantaneo (SWR)
  useEffect(() => {
    const cached = cacheRef.current.get(monthKey) ?? readLocalCache(monthKey);
    if (cached) {
      cacheRef.current.set(monthKey, cached);
      setSummary(cached);
      setLoading(false);
      void fetchSummary(monthKey, { background: true });
    } else {
      setLoading(true);
      void fetchSummary(monthKey, { background: false });
    }
  }, [fetchSummary, monthKey]);

  // Revalidacion silenciosa al volver del segundo plano o recuperar foco
  useEffect(() => {
    const revalidateIfStale = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSyncedAtRef.current > REVALIDATE_INTERVAL_MS) {
        void fetchSummary(monthKey, { background: true });
      }
    };

    document.addEventListener("visibilitychange", revalidateIfStale);
    window.addEventListener("focus", revalidateIfStale);
    return () => {
      document.removeEventListener("visibilitychange", revalidateIfStale);
      window.removeEventListener("focus", revalidateIfStale);
    };
  }, [fetchSummary, monthKey]);

  const refresh = useCallback(
    async (opts?: { background?: boolean }) => {
      const background = opts?.background ?? Boolean(summaryRef.current);
      await fetchSummary(monthKey, { background });
    },
    [fetchSummary, monthKey],
  );

  const loadTokenMeta = useCallback(async () => {
    if (tokenMetaLoaded) return;
    try {
      const r = await fetch("/api/webhook-token");
      if (r.ok) {
        const d = (await r.json()) as { tokens?: TokenMeta[] };
        setTokenMeta(d.tokens ?? []);
      }
    } catch {
      // Ignorar fallo silencioso en carga de metadata
    } finally {
      setTokenMetaLoaded(true);
    }
  }, [tokenMetaLoaded]);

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
      // Actualizacion optimista inmediata en estado y cache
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
          if (e.entry_type === "income") continue;
          if (!e.category_id) uncategorizedCount += 1;
          else if (unnecessaryIds.has(e.category_id)) {
            if (e.currency === "UYU") unnecessaryUYU += Number(e.amount);
            unnecessaryCount += 1;
          }
        }
        const nextSummary: MonthSummaryPayload = {
          ...prev,
          expenses: nextExpenses,
          totals: {
            ...prev.totals,
            unnecessaryUYU,
            unnecessaryCount,
            uncategorizedCount,
          },
        };
        cacheRef.current.set(monthKey, nextSummary);
        writeLocalCache(monthKey, nextSummary);
        return nextSummary;
      });

      await fetch(`/api/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category_id: categoryId, learn_merchant: true }),
      });

      await fetchSummary(monthKey, { background: true });
    },
    [fetchSummary, monthKey],
  );

  return (
    <AppContext.Provider
      value={{
        activeTab,
        navigateTab,
        monthKey,
        setMonthKey,
        stepMonth,
        summary,
        loading,
        error,
        refresh,
        clearCache,
        sheetOpen,
        editingExpense,
        openCreateSheet,
        openEditSheet,
        closeSheet,
        assignCategory,
        tokenMeta,
        tokenMetaLoaded,
        setTokenMeta,
        loadTokenMeta,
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
