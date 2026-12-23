export type AdminDatePreset = "ALL" | "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "LAST_MONTH" | "LAST_3_MONTHS" | "LAST_6_MONTHS" | "THIS_QUARTER" | "THIS_YEAR" | "CUSTOM";

export interface AdminDateRange {
  from?: string;
  to?: string;
}

const BUSINESS_TIME_ZONE = "Asia/Kolkata";

function datePartsInBusinessZone(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
}

function dateKey({ year, month, day }: { year: number; month: number; day: number }): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftCalendarDays(key: string, amount: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + amount));
  return dateKey({ year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() });
}

export function getBusinessDateString(now = new Date()): string {
  return dateKey(datePartsInBusinessZone(now));
}

export function addBusinessCalendarDays(key: string, amount: number): string {
  return shiftCalendarDays(key, amount);
}

export function normalizeAdminDateRange(
  preset: AdminDatePreset,
  now = new Date(),
  custom: AdminDateRange = {}
): AdminDateRange {
  if (preset === "ALL") return {};
  if (preset === "CUSTOM") {
    if (custom.from && custom.to && custom.from > custom.to) {
      throw new Error("From date must be on or before To date.");
    }
    return { from: custom.from || undefined, to: custom.to || undefined };
  }

  const today = dateKey(datePartsInBusinessZone(now));
  if (preset === "TODAY") return { from: today, to: today };
  if (preset === "THIS_MONTH") {
    const [year, month] = today.split("-").map(Number);
    const monthEnd = new Date(Date.UTC(year, month, 0));
    return { from: `${today.slice(0, 7)}-01`, to: dateKey({ year: monthEnd.getUTCFullYear(), month: monthEnd.getUTCMonth() + 1, day: monthEnd.getUTCDate() }) };
  }
  if (preset === "LAST_MONTH" || preset === "LAST_3_MONTHS" || preset === "LAST_6_MONTHS") {
    const [year, month] = today.split("-").map(Number);
    if (preset === "LAST_MONTH") {
      const start = new Date(Date.UTC(year, month - 2, 1));
      const end = new Date(Date.UTC(year, month - 1, 0));
      return { from: dateKey({ year: start.getUTCFullYear(), month: start.getUTCMonth() + 1, day: 1 }), to: dateKey({ year: end.getUTCFullYear(), month: end.getUTCMonth() + 1, day: end.getUTCDate() }) };
    }
    const start = new Date(Date.UTC(year, month - (preset === "LAST_3_MONTHS" ? 3 : 6), 1));
    return { from: dateKey({ year: start.getUTCFullYear(), month: start.getUTCMonth() + 1, day: 1 }), to: today };
  }

  if (preset === "THIS_QUARTER") {
    const [year, month] = today.split("-").map(Number);
    const firstMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const lastDay = new Date(Date.UTC(year, firstMonth + 2, 0));
    return { from: `${year}-${String(firstMonth).padStart(2, "0")}-01`, to: dateKey({ year: lastDay.getUTCFullYear(), month: lastDay.getUTCMonth() + 1, day: lastDay.getUTCDate() }) };
  }
  if (preset === "THIS_YEAR") {
    const year = Number(today.slice(0, 4));
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }

  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = shiftCalendarDays(today, -daysSinceMonday);
  return { from: monday, to: shiftCalendarDays(monday, 6) };
}

/** Convert inclusive Asia/Kolkata calendar dates to [from, toExclusive) UTC timestamps. */
export function toBusinessTimestampBounds(range: AdminDateRange): { from?: string; toExclusive?: string } {
  const timestamp = (key: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new Error("Date must use YYYY-MM-DD format.");
    const [year, month, day] = key.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new Error("Enter a valid calendar date.");
    }
    // Asia/Kolkata is UTC+05:30. The business day starts at 18:30 UTC on the prior date.
    return new Date(date.getTime() - 330 * 60_000).toISOString();
  };
  if (range.to) timestamp(range.to);
  if (range.from && range.to && range.from > range.to) throw new Error("From date must be on or before To date.");
  return {
    from: range.from ? timestamp(range.from) : undefined,
    toExclusive: range.to ? timestamp(shiftCalendarDays(range.to, 1)) : undefined,
  };
}

/** Compare a stored timestamp with inclusive Asia/Kolkata business dates. */
export function timestampInBusinessRange(value: string, range: AdminDateRange): boolean {
  const instant = Date.parse(value);
  if (!Number.isFinite(instant)) throw new Error("Invalid timestamp in financial history.");
  const bounds = toBusinessTimestampBounds(range);
  return (!bounds.from || instant >= Date.parse(bounds.from)) &&
    (!bounds.toExclusive || instant < Date.parse(bounds.toExclusive));
}
