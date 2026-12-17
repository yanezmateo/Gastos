import type { Currency } from "./types";

export function parseFlexibleAmount(input: unknown): number | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input > 0 ? Math.round(input * 100) / 100 : null;
  }
  if (typeof input !== "string") return null;

  const cleaned = input.replace(/[^\d.,-]/g, "").trim();
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  let normalized = cleaned;
  if (lastComma !== -1 && lastDot !== -1) {
    // El ultimo separador suele ser el decimal (ej: 1.250,50 vs 1,250.50)
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (lastComma !== -1) {
    const afterComma = cleaned.slice(lastComma + 1);
    if (afterComma.length <= 2) {
      normalized = cleaned.replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (lastDot !== -1) {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    const afterDot = cleaned.slice(lastDot + 1);
    if (dotCount > 1 || afterDot.length === 3) {
      normalized = cleaned.replace(/\./g, "");
    }
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function parseCurrency(currencyInput: unknown, rawAmountInput?: unknown): Currency {
  const combined = `${String(currencyInput ?? "")} ${String(rawAmountInput ?? "")}`.toUpperCase();
  if (
    combined.includes("USD") ||
    combined.includes("US$") ||
    combined.includes("U$S") ||
    combined.includes("DOLAR") ||
    combined.includes("DÓLAR")
  ) {
    return "USD";
  }
  return "UYU";
}

export function cleanMerchantName(raw: unknown): string {
  const text = String(raw ?? "").trim();
  if (!text) return "Pago Apple Pay";

  const stripped = text
    .replace(/^(MERPAGO\*|MP\*|POS\s+|PAY\*|SUMUP\s*\*|PEDIDOSYA\*)/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!stripped) return text;
  // Capitaliza suavemente si viene todo en mayusculas
  if (stripped === stripped.toUpperCase()) {
    return stripped
      .toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }
  return stripped;
}

export function normalizeMerchant(raw: unknown): string {
  return String(raw ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}
