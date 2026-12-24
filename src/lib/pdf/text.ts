/** Normalize punctuation for PDF text; legacy Helvetica documents keep the safe Rs. fallback. */
export function sanitizePdfValue<T>(value: T, preserveRupee = false): T {
  if (typeof value === "string") {
    let normalized = value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\u00c2\u00b7/g, " | ")
      .replace(/\u00c2\u00a0/g, " ")
      .replace(/\u00e2\u20ac[\u201c\u201d]/g, "-")
      .replace(/\u00e2\u20ac[\u2018\u2019]/g, "'")
      .replace(/Â·/g, " | ")
      .replace(/Â /g, " ")
      .replace(/â€[“”]/g, "-")
      .replace(/â€[‘’]/g, "'")
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2022\u00b7]/g, "|")
    if (!preserveRupee) normalized = normalized.replace(/\u20b9\s*/g, "Rs. ");
    normalized = normalized.replace(/\u2026/g, "...");
    return normalized as T;
  }
  if (Array.isArray(value)) return value.map((item) => sanitizePdfValue(item, preserveRupee)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, sanitizePdfValue(item, preserveRupee)])
    ) as T;
  }
  return value;
}
