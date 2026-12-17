import type { Currency } from "./types";

const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const MONTHS_SHORT_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

export const APP_TIMEZONE = "America/Montevideo";

export function formatMoney(amount: number, currency: Currency): string {
  const num = Number(amount) || 0;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  const formatted = new Intl.NumberFormat("es-UY", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);

  return currency === "USD" ? `US$ ${formatted}` : `$U ${formatted}`;
}

export function getMonthKeyFromDate(date: Date, timeZone = APP_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? String(date.getUTCFullYear());
  const month = parts.find((p) => p.type === "month")?.value ?? String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export function getCurrentMonthKey(): string {
  return getMonthKeyFromDate(new Date(), APP_TIMEZONE);
}

export function isValidMonthKey(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-01$/.test(value));
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const [y, m] = monthKey.split("-").map(Number);
  const idx = Math.max(0, Math.min(11, (m || 1) - 1));
  return `${short ? MONTHS_SHORT_ES[idx] : MONTHS_ES[idx]} ${y}`;
}

export function formatDayHeader(isoString: string, timeZone = APP_TIMEZONE): string {
  const date = new Date(isoString);
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const targetKey = new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);

  if (todayKey === targetKey) return "Hoy";

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = new Intl.DateTimeFormat("en-CA", { timeZone }).format(yesterday);
  if (yesterdayKey === targetKey) return "Ayer";

  return new Intl.DateTimeFormat("es-UY", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatShortDate(isoString: string, timeZone = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("es-UY", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(isoString));
}

export function formatTime(isoString: string, timeZone = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("es-UY", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(isoString));
}
