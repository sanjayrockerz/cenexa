export interface InvoiceInstalmentDraft {
  amountPaise: number;
  dueDate: string;
}

function parseCalendarDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Enter a valid instalment date.");
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error("Enter a valid instalment date.");
  }
  return parsed;
}

function toCalendarDate(value: Date): string {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
}

/** Adds calendar months while clamping end-of-month dates (for example Jan 31 → Feb 28). */
export function addCalendarMonths(value: string, months: number): string {
  const start = parseCalendarDate(value);
  if (!Number.isInteger(months) || months < 0) throw new Error("Month offset must be a non-negative whole number.");
  const targetMonthIndex = start.getUTCFullYear() * 12 + start.getUTCMonth() + months;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return toCalendarDate(new Date(Date.UTC(targetYear, targetMonth, Math.min(start.getUTCDate(), lastDay))));
}

/** Splits an invoice's remaining paise evenly, assigning any rounding remainder to the last due. */
export function buildInvoiceInstalmentSchedule(
  totalPaise: number,
  advancePaise: number,
  count: number,
  firstDueDate: string,
): InvoiceInstalmentDraft[] {
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) throw new Error("Invoice total must be a positive whole-paise amount.");
  if (!Number.isSafeInteger(advancePaise) || advancePaise < 0 || advancePaise >= totalPaise) {
    throw new Error("Expected advance must be less than the invoice total.");
  }
  if (!Number.isInteger(count) || count < 1 || count > 36) throw new Error("Choose between 1 and 36 instalments.");
  parseCalendarDate(firstDueDate);
  const remainingPaise = totalPaise - advancePaise;
  if (remainingPaise < count) throw new Error("The remaining amount must cover at least one paisa per instalment.");
  const base = Math.floor(remainingPaise / count);
  return Array.from({ length: count }, (_, index) => ({
    amountPaise: index === count - 1 ? remainingPaise - base * (count - 1) : base,
    dueDate: addCalendarMonths(firstDueDate, index),
  }));
}

export function validateInvoiceInstalmentSchedule(
  remainingPaise: number,
  schedule: InvoiceInstalmentDraft[],
): string | null {
  if (!Number.isSafeInteger(remainingPaise) || remainingPaise <= 0) return "The remaining invoice balance must be positive.";
  if (schedule.length < 1 || schedule.length > 36) return "Choose between 1 and 36 instalments.";
  let previousDate = "";
  let total = 0;
  for (const row of schedule) {
    if (!Number.isSafeInteger(row.amountPaise) || row.amountPaise <= 0) return "Each instalment amount must be a positive whole-paise amount.";
    try {
      parseCalendarDate(row.dueDate);
    } catch {
      return "Enter a valid date for every instalment.";
    }
    if (previousDate && row.dueDate <= previousDate) return "Instalment due dates must be in increasing order.";
    previousDate = row.dueDate;
    total += row.amountPaise;
  }
  if (!Number.isSafeInteger(total) || total !== remainingPaise) return "Instalment amounts must add up exactly to the remaining invoice balance.";
  return null;
}
