export const PAYMENT_METHOD_OPTIONS = [
  { value: "BANK_TRANSFER", label: "Bank Transfer / NEFT" },
  { value: "UPI_QR", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "CHEQUE", label: "Cheque" },
] as const;

const paymentMethodLabels = new Map<string, string>([
  ["BANK_TRANSFER", "Bank Transfer / NEFT"],
  ["UPI_QR", "UPI"],
  ["UPI", "UPI"],
  ["CASH", "Cash"],
  ["CARD", "Card"],
  ["CHEQUE", "Cheque"],
]);

export function paymentMethodLabel(value?: string | null): string {
  if (!value) return "Unavailable";
  return paymentMethodLabels.get(value.toUpperCase()) || value.replaceAll("_", " ");
}

export function orderPaymentMethods<T extends { value: string }>(options: readonly T[]): T[] {
  const rank: Record<string, number> = { BANK_TRANSFER: 0, UPI_QR: 1, UPI: 1, CASH: 2, CARD: 3, CHEQUE: 4 };
  return options.map((option, index) => ({ option, index })).sort((a, b) =>
    (rank[a.option.value] ?? 100) - (rank[b.option.value] ?? 100) || a.index - b.index
  ).map(({ option }) => option);
}
