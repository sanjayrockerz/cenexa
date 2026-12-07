export function displayLabel(value?: string | null): string {
  if (!value) return "Not recorded";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function divisionLabel(value?: string | null): string {
  if (value === "WEB_DEV") return "Web Development";
  if (value === "DIGITAL_MKT") return "Digital Marketing";
  if (value === "COMBINED") return "Combined";
  return displayLabel(value);
}

export function paymentMethodLabel(value?: string | null): string {
  if (value === "CASH") return "Cash";
  if (["BANK_TRANSFER", "UPI", "UPI_QR"].includes(value || "")) return "Bank Transfer / UPI";
  return displayLabel(value);
}
