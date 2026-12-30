export function formatInvoiceActionError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || "");
  const lower = raw.toLowerCase();

  if (lower.includes("administrator access required") || lower.includes("unauthorized") || lower.includes("permission")) {
    return "You do not have permission to perform this action.";
  }
  if (lower.includes("invoice not found") || lower.includes("changed before it could be deleted")) {
    return "This record is no longer available.";
  }
  if (lower.includes("only unissued draft invoices can be deleted")) {
    return "Only unissued draft invoices can be deleted.";
  }
  if (
    lower.includes("recorded payments or advance allocations") ||
    lower.includes("linked to a financial record") ||
    lower.includes("violates foreign key constraint")
  ) {
    return "This invoice cannot be deleted because it has associated payments or linked financial records.";
  }
  if (lower.includes("cancellation reason")) {
    return "A cancellation reason of at least 8 characters is required.";
  }
  if (lower.includes("cannot be cancelled") || lower.includes("already cancelled")) {
    return raw;
  }

  return "Unable to complete the request. Please try again.";
}
