/** Preserve user text and Unicode exactly for Unicode-capable PDF fonts. */
export function sanitizePdfValue<T>(value: T, _preserveRupee = true): T {
  if (typeof value === "string") return value as T;
  if (Array.isArray(value)) return value.map((item) => sanitizePdfValue(item, _preserveRupee)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, sanitizePdfValue(item, _preserveRupee)])
    ) as T;
  }
  return value;
}
