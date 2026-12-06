export function selectNextUnpaidAdvanceInstalment<T extends { dueDate: string; status: string }>(
  instalments: T[]
): T | undefined {
  return [...instalments]
    .filter((instalment) => instalment.status === "PENDING" || instalment.status === "OVERDUE")
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate))[0];
}
