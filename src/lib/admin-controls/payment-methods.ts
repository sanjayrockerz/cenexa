export const PAYMENT_METHOD_OPTIONS = [
  { value: "BANK_TRANSFER", label: "Bank Transfer / UPI" },
  { value: "CASH", label: "Cash" },
] as const;

export const NEW_PAYMENT_METHOD_VALUES = ["BANK_TRANSFER", "CASH"] as const;
export type NewPaymentMethod = (typeof NEW_PAYMENT_METHOD_VALUES)[number];
export type HistoricalPaymentMethod = NewPaymentMethod | "UPI_QR" | "UPI" | "CARD" | "CHEQUE";

export type PaymentMovementCategory = "DIGITAL" | "CASH" | "HISTORICAL_OTHER" | "NON_CASH";

export function paymentMovementCategory(value?: string | null): PaymentMovementCategory {
  if (value === "CASH") return "CASH";
  if (value === "BANK_TRANSFER" || value === "UPI_QR" || value === "UPI") return "DIGITAL";
  if (value === "CARD" || value === "CHEQUE") return "HISTORICAL_OTHER";
  return "NON_CASH";
}

const paymentMethodLabels = new Map<string, string>([
  ["BANK_TRANSFER", "Bank Transfer / UPI"],
  ["UPI_QR", "Bank Transfer / UPI"],
  ["UPI", "Bank Transfer / UPI"],
  ["CASH", "Cash"],
  ["CARD", "Card"],
  ["CHEQUE", "Cheque"],
]);

export function paymentMethodLabel(value?: string | null): string {
  if (!value) return "Unavailable";
  return paymentMethodLabels.get(value.toUpperCase()) || value.replaceAll("_", " ");
}

export function orderPaymentMethods<T extends { value: string }>(options: readonly T[]): T[] {
  const allowed = new Set<string>(NEW_PAYMENT_METHOD_VALUES);
  return NEW_PAYMENT_METHOD_VALUES.flatMap((value) => options.filter((option) => option.value === value)).filter((option) => allowed.has(option.value));
}
