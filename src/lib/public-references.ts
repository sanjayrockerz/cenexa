function referenceHash(seed: number, value: string) {
  let hash = seed;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function inquiryReference(id: string, createdAt: string) {
  const date = new Date(createdAt);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const datePart = `${values.year}${values.month}${values.day}`;
  const token = `${referenceHash(0x811c9dc5, id)}${referenceHash(0x12345678, `${id}:cenexa`)}`.slice(0, 12).toUpperCase();
  return `INQ-${datePart}-${token}`;
}
