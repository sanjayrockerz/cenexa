"use server";

import type { ClientSpendEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";

export interface ExtendedClientSpendEntity extends ClientSpendEntity {
  projectId?: string;
  entryKind: "DEPOSIT" | "EXPENDITURE" | "RETURN_UNUSED" | "REIMBURSEMENT";
  recoveredPaise: number;
  remainingRecoverablePaise: number;
  receiptPath?: string;
}

export async function getClientSpends(customerId?: string): Promise<ExtendedClientSpendEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("client_spends").select("*").order("spend_date", { ascending: false });
  if (customerId) query = query.eq("customer_id", customerId);

  const { data: rows, error } = await query;
  if (error) throw new Error(`Failed to fetch historical client funds: ${error.message}`);

  const spendRows = (rows || []) as Record<string, unknown>[];
  const customerIds = [...new Set(spendRows.map((row) => String(row.customer_id)))];
  const invoiceIds = [...new Set(spendRows.map((row) => row.re_billed_invoice_id ? String(row.re_billed_invoice_id) : "").filter(Boolean))];
  const [{ data: cusRows }, { data: invRows }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name").in("id", customerIds) : Promise.resolve({ data: [] }),
    invoiceIds.length ? supabase.from("invoices").select("id, invoice_number").in("id", invoiceIds) : Promise.resolve({ data: [] }),
  ]);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const invMap = new Map<string, string>(
    ((invRows || []) as { id: string; invoice_number: string }[]).map((i) => [i.id, i.invoice_number])
  );

  return spendRows.map((r) => {
    const amt = Number(r.amount_paise || 0);
    const recovered = Number(r.recovered_paise || 0);
    return {
      id: String(r.id),
      spendCode: String(r.spend_code),
      customerId: String(r.customer_id),
      customerName:
        cusMap.get(String(r.customer_id)) ||
        (r.customer_name ? String(r.customer_name) : "Unknown Customer"),
      projectId: r.project_id ? String(r.project_id) : undefined,
      projectName: r.project_name ? String(r.project_name) : "",
      platformVendor: r.platform_vendor ? String(r.platform_vendor) : "Meta Ads Manager",
      description: r.description ? String(r.description) : "",
      adAccountPlatform: "META_ADS",
      fundingType: String(r.funding_type) as ClientSpendEntity["fundingType"],
      entryKind: String(r.entry_kind || "EXPENDITURE") as ExtendedClientSpendEntity["entryKind"],
      allocatedBudgetPaise: Number(r.budget_deposited_paise || 0),
      budgetDepositedPaise: Number(r.budget_deposited_paise || 0),
      spentPaise: amt,
      amountPaise: amt,
      amountSpentPaise: amt,
      recoveredPaise: recovered,
      remainingRecoverablePaise:
        String(r.funding_type) === "RECOVERABLE_POST_PAY" ? Math.max(0, amt - recovered) : 0,
      spendDate: String(r.spend_date),
      reBilledInvoiceNumber: r.re_billed_invoice_id
        ? invMap.get(String(r.re_billed_invoice_id)) || String(r.re_billed_invoice_id)
        : null,
      receiptRef: r.receipt_ref ? String(r.receipt_ref) : undefined,
      receiptPath: r.receipt_path ? String(r.receipt_path) : undefined,
      status: String(r.status) as ClientSpendEntity["status"],
      createdAt: String(r.created_at),
    };
  });
}
