export function notificationSnoozedUntil(now: Date, durationMinutes: number): string {
  const safeDuration = Number.isFinite(durationMinutes) ? Math.max(5, durationMinutes) : 1440;
  return new Date(now.getTime() + safeDuration * 60_000).toISOString();
}

export type NotificationDueState = "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "OUTSIDE_WINDOW" | "UNDATED";

export function notificationDueState(dueDate: string | null | undefined, today: string, leadLimit: string): NotificationDueState {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(`${dueDate}T00:00:00Z`))) return "UNDATED";
  if (dueDate < today) return "OVERDUE";
  if (dueDate === today) return "DUE_TODAY";
  return dueDate <= leadLimit ? "UPCOMING" : "OUTSIDE_WINDOW";
}
