"use server";

import type { ClientSpendEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

export async function getClientSpends(): Promise<ClientSpendEntity[]> {
  const { supabase } = await requireAdminSession();

  const [{ data: rows, error }, { data: cusRows }] = await Promise.all([
    supabase.from("client_spends").select("*").order("spend_date", { ascending: false }),
    supabase.from("customers").select("id, company_name"),
  ]);

  if (error) throw new Error(`Failed to fetch client ad spends: ${error.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    spendCode: String(r.spend_code),
    customerId: String(r.customer_id),
    customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
    adAccountPlatform: String(r.ad_account_platform) as ClientSpendEntity["adAccountPlatform"],
    fundingType: String(r.funding_type) as ClientSpendEntity["fundingType"],
    allocatedBudgetPaise: Number(r.allocated_budget_paise || 0),
    spentPaise: Number(r.spent_paise || 0),
    spendDate: String(r.spend_date),
    reBilledInvoiceNumber: r.rebilled_invoice_id ? String(r.rebilled_invoice_id) : null,
    status: String(r.status) as ClientSpendEntity["status"],
    createdAt: String(r.created_at),
  }));
}

export async function recordClientSpend(input: {
  customerId: string;
  customerName?: string;
  projectName?: string;
  description?: string;
  adAccountPlatform?: ClientSpendEntity["adAccountPlatform"];
  platformVendor?: string;
  fundingType: ClientSpendEntity["fundingType"];
  allocatedBudgetPaise?: number;
  budgetDepositedPaise?: number;
  spentPaise?: number;
  amountPaise?: number;
  spendDate?: string;
  receiptRef?: string;
}): Promise<ClientSpendEntity> {
  const { supabase } = await requireAdminSession();
  const spendCode = await generateNextCode(supabase, "client_spends", "spend_code", "ADS-");
  const allocated = input.allocatedBudgetPaise ?? input.budgetDepositedPaise ?? input.amountPaise ?? 0;
  const spent = input.spentPaise ?? input.amountPaise ?? 0;

  const { data, error } = await supabase
    .from("client_spends")
    .insert({
      spend_code: spendCode,
      customer_id: input.customerId,
      ad_account_platform: input.adAccountPlatform || "META_ADS",
      funding_type: input.fundingType,
      allocated_budget_paise: allocated,
      spent_paise: spent,
      spend_date: input.spendDate || new Date().toISOString().split("T")[0],
      status: "ACTIVE",
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to record client ad spend.");

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "RECORD_CLIENT_SPEND", entityType: "FINANCE", entityId: id });
  const list = await getClientSpends();
  return list.find((s) => s.id === id)!;
}

export async function markSpendReBilled(
  spendId: string,
  invoiceId: string
): Promise<ClientSpendEntity | null> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("client_spends")
    .update({ status: "RE_BILLED", rebilled_invoice_id: invoiceId } as never)
    .eq("id", spendId);

  if (error) throw new Error(error.message);
  await recordAudit({ action: "MARK_SPEND_REBILLED", entityType: "FINANCE", entityId: spendId });
  const list = await getClientSpends();
  return list.find((s) => s.id === spendId) || null;
}
