export function getInvoiceRpcUnavailableMessage(
  code: string | undefined,
  message: string | undefined,
  hasPaymentSchedule: boolean,
): string | null {
  if (code !== "PGRST202" && code !== "42883") return null;

  if (message?.includes("create_invoice_with_issued_number_atomic")) {
    return "Invoice issuance is temporarily unavailable because the required Supabase invoice function is not installed. No invoice was created; retry after the database update.";
  }

  if (hasPaymentSchedule) {
    return "Invoice payment schedules are unavailable until the approved Supabase migration is installed. No invoice was created; your request is safe to retry after the update.";
  }

  return "Invoice issuance is temporarily unavailable because the required Supabase function is not installed. No invoice was created; retry after the database update.";
}
