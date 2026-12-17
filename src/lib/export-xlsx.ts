import * as XLSX from "xlsx";
import { formatMonthLabel, formatShortDate, formatTime } from "./formatters";
import type { Category, Expense } from "./types";

const SOURCE_LABELS: Record<string, string> = {
  apple_pay: "Apple Pay",
  recurring: "Fijo / Suscripción",
  manual: "Manual",
};

export function exportMonthToXlsx(params: {
  monthKey: string;
  salaryUYU: number;
  expenses: Expense[];
  categories: Category[];
}) {
  const { monthKey, salaryUYU, expenses, categories } = params;
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const rows = expenses.map((exp) => {
    const isIncome = exp.entry_type === "income";
    return {
      Fecha: formatShortDate(exp.occurred_at),
      Hora: formatTime(exp.occurred_at),
      Tipo: isIncome ? "Ingreso" : "Gasto",
      Comercio: exp.merchant_clean,
      Categoría: isIncome
        ? "Ingreso extra"
        : exp.category_id
          ? (catMap.get(exp.category_id) ?? "Otros")
          : "Sin categorizar",
      Origen: isIncome ? "Ingreso extra" : SOURCE_LABELS[exp.source] ?? exp.source,
      Moneda: exp.currency,
      Monto: Number(exp.amount),
      Notas: exp.notes ?? "",
    };
  });

  const spendItems = expenses.filter((e) => e.entry_type !== "income");
  const incomeItems = expenses.filter((e) => e.entry_type === "income");

  const totalUYU = spendItems
    .filter((e) => e.currency === "UYU")
    .reduce((acc, e) => acc + Number(e.amount), 0);
  const totalUSD = spendItems
    .filter((e) => e.currency === "USD")
    .reduce((acc, e) => acc + Number(e.amount), 0);
  const extraIncomeUYU = incomeItems
    .filter((e) => e.currency === "UYU")
    .reduce((acc, e) => acc + Number(e.amount), 0);
  const extraIncomeUSD = incomeItems
    .filter((e) => e.currency === "USD")
    .reduce((acc, e) => acc + Number(e.amount), 0);

  const summaryMap = new Map<string, { name: string; uyu: number; usd: number }>();
  for (const cat of categories) {
    summaryMap.set(cat.id, { name: cat.name, uyu: 0, usd: 0 });
  }
  summaryMap.set("uncategorized", { name: "Sin categorizar", uyu: 0, usd: 0 });

  for (const exp of spendItems) {
    const key = exp.category_id && summaryMap.has(exp.category_id) ? exp.category_id : "uncategorized";
    const entry = summaryMap.get(key)!;
    if (exp.currency === "USD") entry.usd += Number(exp.amount);
    else entry.uyu += Number(exp.amount);
  }

  const summaryRows: Array<Record<string, string | number>> = [
    { Concepto: `Resumen ${formatMonthLabel(monthKey)}`, "Total UYU ($U)": "", "Total USD (US$)": "" },
    { Concepto: "Sueldo del mes (UYU)", "Total UYU ($U)": salaryUYU, "Total USD (US$)": "" },
    ...(extraIncomeUYU > 0 || extraIncomeUSD > 0
      ? [{ Concepto: "Ingresos extra", "Total UYU ($U)": extraIncomeUYU, "Total USD (US$)": extraIncomeUSD }]
      : []),
    { Concepto: "Total gastado", "Total UYU ($U)": totalUYU, "Total USD (US$)": totalUSD },
    { Concepto: "Disponible en UYU", "Total UYU ($U)": salaryUYU + extraIncomeUYU - totalUYU, "Total USD (US$)": "" },
    { Concepto: "", "Total UYU ($U)": "", "Total USD (US$)": "" },
    { Concepto: "Desglose por categoría", "Total UYU ($U)": "UYU", "Total USD (US$)": "USD" },
  ];

  for (const item of summaryMap.values()) {
    if (item.uyu === 0 && item.usd === 0) continue;
    summaryRows.push({
      Concepto: item.name,
      "Total UYU ($U)": item.uyu,
      "Total USD (US$)": item.usd,
    });
  }

  const wb = XLSX.utils.book_new();
  const wsMovs = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [{ Fecha: "", Hora: "", Tipo: "", Comercio: "Sin movimientos en este mes", Categoría: "", Origen: "", Moneda: "", Monto: 0, Notas: "" }],
  );
  wsMovs["!cols"] = [
    { wch: 12 },
    { wch: 8 },
    { wch: 10 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 9 },
    { wch: 14 },
    { wch: 28 },
  ];

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 30 }, { wch: 18 }, { wch: 18 }];

  XLSX.utils.book_append_sheet(wb, wsMovs, "Movimientos");
  XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen");

  const fileMonth = monthKey.slice(0, 7);
  XLSX.writeFile(wb, `Gastos-${fileMonth}.xlsx`);
}
