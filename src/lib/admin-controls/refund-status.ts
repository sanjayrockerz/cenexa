/** Keep historical rows intact while counting only processed refunds. */
export function processedRefunds<T extends { status: string }>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.status === "PROCESSED");
}

export function validatedRefundStatus(value: unknown): "PROCESSED" | "CANCELLED" {
  if (value !== "PROCESSED" && value !== "CANCELLED") throw new Error("A refund record has an invalid status; totals cannot be displayed safely.");
  return value;
}
