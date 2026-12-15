export function inquiryReference(id: string, createdAt: string) {
  const date = new Date(createdAt);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const datePart = `${values.year}${values.month}${values.day}`;
  const token = id.replaceAll("-", "").slice(0, 12).toUpperCase();
  return `INQ-${datePart}-${token}`;
}
