"use server";

import type { ClientSpendEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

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
  if (error) throw new Error(`Failed to fetch client ad spends: ${error.message}`);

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

export async function recordClientSpend(input: {
  customerId: string;
  customerName?: string;
  projectId?: string;
  projectName?: string;
  description?: string;
  adAccountPlatform?: ClientSpendEntity["adAccountPlatform"];
  platformVendor?: string;
  fundingType: ClientSpendEntity["fundingType"];
  entryKind?: "DEPOSIT" | "EXPENDITURE" | "RETURN_UNUSED" | "REIMBURSEMENT";
  allocatedBudgetPaise?: number;
  budgetDepositedPaise?: number;
  spentPaise?: number;
  amountPaise?: number;
  spendDate?: string;
  receiptRef?: string;
  receiptPath?: string;
  idempotencyKey?: string;
}): Promise<ExtendedClientSpendEntity> {
  const { supabase } = await requireAdminSession();

  if (input.idempotencyKey) {
    const { data: existing } = await supabase
      .from("client_spends")
      .select("id")
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();
    if (existing) {
      const list = await getClientSpends();
      return list.find((s) => s.id === String((existing as { id: string }).id))!;
    }
  }

  const deposited = input.budgetDepositedPaise ?? input.allocatedBudgetPaise ?? 0;
  const amount = input.amountPaise ?? input.spentPaise ?? 0;
  if (amount <= 0 && deposited <= 0) {
    throw new Error("Either deposited budget or expenditure amount must be greater than zero.");
  }

  const { data: cus } = await supabase
    .from("customers")
    .select("company_name")
    .eq("id", input.customerId)
    .maybeSingle();

  const resolvedCusName =
    (cus as { company_name?: string } | null)?.company_name || input.customerName || "Customer";

  if (input.fundingType === "PASS_THROUGH_FUND" && (input.entryKind || "EXPENDITURE") === "EXPENDITURE" && amount > 0) {
    const { data: rpcId, error: rpcErr } = await supabase.rpc("record_pass_through_spend_atomic", {
      p_customer_id: input.customerId,
      p_customer_name: resolvedCusName,
      p_project_id: input.projectId || null,
      p_project_name: input.projectName?.trim() || "Ad Campaign",
      p_spend_date: input.spendDate || new Date().toISOString().split("T")[0],
      p_platform_vendor: input.platformVendor?.trim() || input.adAccountPlatform || "Meta Ads Manager",
      p_description: input.description?.trim() || "Client advertising fund entry",
      p_amount_paise: amount,
      p_receipt_ref: input.receiptRef?.trim() || null,
      p_receipt_path: input.receiptPath || null,
      p_idempotency_key: input.idempotencyKey || null,
    } as never);
    if (rpcErr || !rpcId) {
      throw new Error(rpcErr?.message || "Failed to record pass-through client expenditure.");
    }
    const id = String(rpcId);
    await recordAudit({
      action: "RECORD_CLIENT_SPEND",
      entityType: "FINANCE",
      entityId: id,
      metadata: { fundingType: input.fundingType, amountPaise: amount },
    });
    const list = await getClientSpends();
    return list.find((s) => s.id === id)!;
  }

  const spendCode = await generateNextCode(supabase, "client_spends", "spend_code", "ADS-");

  const { data, error } = await supabase
    .from("client_spends")
    .insert({
      spend_code: spendCode,
      customer_id: input.customerId,
      customer_name:
        (cus as { company_name?: string } | null)?.company_name ||
        input.customerName ||
        "Customer",
      project_id: input.projectId || null,
      project_name: input.projectName?.trim() || "Ad Campaign",
      spend_date: input.spendDate || new Date().toISOString().split("T")[0],
      platform_vendor: input.platformVendor?.trim() || input.adAccountPlatform || "Meta Ads Manager",
      description: input.description?.trim() || "Client advertising fund entry",
      amount_paise: amount,
      funding_type: input.fundingType,
      entry_kind: input.entryKind || "EXPENDITURE",
      budget_deposited_paise: input.fundingType === "PASS_THROUGH_FUND" ? deposited : 0,
      receipt_ref: input.receiptRef?.trim() || null,
      receipt_path: input.receiptPath || null,
      status: "ACTIVE",
      idempotency_key: input.idempotencyKey || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505" && input.idempotencyKey) {
      const list = await getClientSpends();
      return list[0];
    }
    throw new Error(error?.message || "Failed to record client ad spend.");
  }

  const id = String((data as { id: string }).id);
  await recordAudit({
    action: "RECORD_CLIENT_SPEND",
    entityType: "FINANCE",
    entityId: id,
    metadata: { spendCode, fundingType: input.fundingType, amountPaise: amount, depositedPaise: deposited },
  });
  const list = await getClientSpends();
  return list.find((s) => s.id === id)!;
}

export async function markSpendReBilled(
  spendId: string,
  invoiceId: string
): Promise<ExtendedClientSpendEntity | null> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase.rpc("mark_spend_rebilled_atomic", {
    p_spend_id: spendId,
    p_invoice_id: invoiceId,
  } as never);

  if (error) throw new Error(error.message);
  await recordAudit({
    action: "MARK_SPEND_REBILLED",
    entityType: "FINANCE",
    entityId: spendId,
    metadata: { invoiceId },
  });
  const list = await getClientSpends();
  return list.find((s) => s.id === spendId) || null;
}

export async function recordRecoverableReimbursement(input: {
  spendId: string;
  invoiceId?: string;
  amountPaise: number;
  referenceNote?: string;
  idempotencyKey?: string;
}): Promise<ExtendedClientSpendEntity | null> {
  const { session, supabase } = await requireAdminSession();

  const { error: recErr } = await supabase.rpc("record_recoverable_reimbursement_atomic", {
    p_spend_id: input.spendId,
    p_invoice_id: input.invoiceId || null,
    p_amount_paise: input.amountPaise,
    p_reference_note: input.referenceNote?.trim() || null,
    p_idempotency_key: input.idempotencyKey || null,
    p_actor_email: session.profile.email,
  } as never);

  if (recErr) {
    throw new Error(recErr.message);
  }

  await recordAudit({
    action: "RECORD_SPEND_RECOVERY",
    entityType: "FINANCE",
    entityId: input.spendId,
    metadata: { amountPaise: input.amountPaise, invoiceId: input.invoiceId },
  });

  const updated = await getClientSpends();
  return updated.find((s) => s.id === input.spendId) || null;
}
