export function notificationSnoozedUntilIstMidnight(now: Date): string {
  const todayInIst = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  // Midnight at the start of the next IST date is 18:30 UTC on the current IST date.
  return new Date(Date.parse(`${todayInIst}T18:30:00.000Z`)).toISOString();
}

export function notificationObligationKey(identity: {
  obligationId: string;
  dueDate?: string | null;
}): string {
  const obligationId = encodeURIComponent(identity.obligationId.trim());
  const dueDate = encodeURIComponent(identity.dueDate?.trim() || "undated");
  return `obligation:${obligationId}:${dueDate}`;
}

export type NotificationDueState = "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "OUTSIDE_WINDOW" | "UNDATED";

export function notificationDueState(dueDate: string | null | undefined, today: string, leadLimit: string): NotificationDueState {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(`${dueDate}T00:00:00Z`))) return "UNDATED";
  if (dueDate < today) return "OVERDUE";
  if (dueDate === today) return "DUE_TODAY";
  return dueDate <= leadLimit ? "UPCOMING" : "OUTSIDE_WINDOW";
}
