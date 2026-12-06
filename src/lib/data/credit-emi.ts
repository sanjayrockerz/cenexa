"use server";

import { z } from "zod";
import type { EmiPlanEntity, EmiInstalmentEntity, InvoiceEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";
import { getInvoices } from "./invoices";

const createEmiPlanSchema = z.object({
  customerId: z.string().min(1),
  invoiceId: z.string().optional(),
  serviceId: z.string().optional(),
  serviceName: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalPrincipalPaise: z.number().int().positive(),
  downPaymentPaise: z.number().int().nonnegative().default(0),
  chargeType: z.enum(["FLAT_RUPEE", "PERCENTAGE"]).optional(),
  chargeValue: z.number().nonnegative().optional(),
  durationMonths: z.number().int().min(2).max(36),
  startDate: z.string().min(1),
});

export type CreateEmiPlanInput = z.infer<typeof createEmiPlanSchema>;

export interface CreditAgingReport {
  totalOutstandingPaise: number;
  bucket0to30Paise: number;
  bucket31to60Paise: number;
  bucket61to90Paise: number;
  bucket90PlusPaise: number;
}

export async function getEmiPlans(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string
): Promise<EmiPlanEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("emi_plans").select("*").order("created_at", { ascending: false });
  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }
  if (customerId) query = query.eq("customer_id", customerId);

  const [{ data: rows, error }, { data: cusRows }] = await Promise.all([
    query,
    customerId
      ? supabase.from("customers").select("id, company_name").eq("id", customerId)
      : supabase.from("customers").select("id, company_name"),
  ]);

  if (error) throw new Error(`Failed to fetch EMI plans: ${error.message}`);

  const planIds = ((rows || []) as Record<string, unknown>[]).map((row) => String(row.id));
  const { data: instRows, error: instalmentError } = planIds.length
    ? await supabase.from("emi_instalments").select("*").in("emi_id", planIds).order("instalment_number", { ascending: true })
    : { data: [] };
  if (instalmentError) throw new Error(`Failed to fetch EMI instalments: ${instalmentError.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  const instMap = new Map<string, EmiInstalmentEntity[]>();
  for (const r of (instRows || []) as Record<string, unknown>[]) {
    const planId = String(r.emi_id);
    const arr = instMap.get(planId) || [];
    arr.push({
      id: String(r.id),
      emiId: planId,
      instalmentNumber: Number(r.instalment_number || 1),
      amountPaise: Number(r.amount_paise || 0),
      dueDate: String(r.due_date),
      status: String(r.status) as EmiInstalmentEntity["status"],
      paidDate: r.paid_date ? String(r.paid_date) : undefined,
    });
    instMap.set(planId, arr);
  }

  return ((rows || []) as Record<string, unknown>[]).map((r) => {
    const id = String(r.id);
    return {
      id,
      emiNumber: String(r.emi_number || ""),
      customerId: String(r.customer_id),
      customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
      invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
      businessDivision: String(r.business_division) as EmiPlanEntity["businessDivision"],
      totalPrincipalPaise: Number(r.total_principal_paise || 0),
      downPaymentPaise: Number(r.down_payment_paise || 0),
      chargePaise: Number(r.charge_paise || 0),
      totalPayablePaise: Number(r.total_payable_paise || 0),
      durationMonths: Number(r.duration_months || 1),
      monthlyInstalmentPaise: Number(r.monthly_instalment_paise || 0),
      startDate: String(r.start_date),
      status: String(r.status) as EmiPlanEntity["status"],
      instalments: instMap.get(id) || [],
      createdAt: String(r.created_at),
    };
  });
}

export async function createEmiPlan(input: CreateEmiPlanInput): Promise<EmiPlanEntity> {
  const parsed = createEmiPlanSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const planNumber = await generateNextCode(supabase, "emi_plans", "emi_number", "EMI-");
  let chargePaise = 0;
  if (parsed.chargeType === "FLAT_RUPEE" && parsed.chargeValue) {
    chargePaise = Math.round(parsed.chargeValue * 100);
  } else if (parsed.chargeType === "PERCENTAGE" && parsed.chargeValue) {
    chargePaise = Math.round((parsed.totalPrincipalPaise * parsed.chargeValue) / 100);
  }
  const financedPaise = Math.max(0, parsed.totalPrincipalPaise - parsed.downPaymentPaise + chargePaise);
  if (financedPaise <= 0) {
    throw new Error("Financed EMI balance after down payment must be greater than zero.");
  }
  const baseInstalmentPaise = Math.floor(financedPaise / parsed.durationMonths);
  const lastInstalmentPaise = financedPaise - baseInstalmentPaise * (parsed.durationMonths - 1);
  const instalmentAmountPaise = baseInstalmentPaise;

  const { data, error } = await supabase
    .from("emi_plans")
    .insert({
      emi_number: planNumber,
      customer_id: parsed.customerId,
      invoice_id: parsed.invoiceId || null,
      business_division: parsed.businessDivision,
      total_principal_paise: parsed.totalPrincipalPaise,
      down_payment_paise: parsed.downPaymentPaise,
      charge_type: parsed.chargeType || null,
      charge_value: parsed.chargeValue || 0,
      charge_paise: chargePaise,
      total_payable_paise: financedPaise,
      duration_months: parsed.durationMonths,
      monthly_instalment_paise: instalmentAmountPaise,
      start_date: parsed.startDate,
      status: "ACTIVE",
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create EMI plan.");

  const planId = String((data as { id: string }).id);
  const start = new Date(parsed.startDate);
  const instalments = Array.from({ length: parsed.durationMonths }, (_, idx) => {
    const due = new Date(start);
    due.setMonth(due.getMonth() + idx + 1);
    return {
      emi_id: planId,
      instalment_number: idx + 1,
      amount_paise: idx === parsed.durationMonths - 1 ? lastInstalmentPaise : baseInstalmentPaise,
      due_date: due.toISOString().split("T")[0],
      status: "PENDING",
    };
  });

  await supabase.from("emi_instalments").insert(instalments as never);

  await recordAudit({
    action: "CREATE_EMI_PLAN",
    entityType: "EMI_PLAN",
    entityId: planId,
    metadata: {
      planNumber,
      financedPaise,
      durationMonths: parsed.durationMonths,
      serviceId: parsed.serviceId || null,
      serviceName: parsed.serviceName || null,
    },
  });

  const all = await getEmiPlans();
  return all.find((p) => p.id === planId)!;
}

export async function getCreditAgingReport(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  preloadedInvoices?: InvoiceEntity[]
): Promise<CreditAgingReport> {
  const invoices = preloadedInvoices || (await getInvoices({ division }));
  const now = new Date();
  let totalOutstandingPaise = 0;
  let bucket0to30Paise = 0;
  let bucket31to60Paise = 0;
  let bucket61to90Paise = 0;
  let bucket90PlusPaise = 0;

  for (const inv of invoices) {
    if (inv.status === "PAID" || inv.status === "DRAFT" || inv.status === "CANCELLED" || inv.balancePaise <= 0) {
      continue;
    }
    totalOutstandingPaise += inv.balancePaise;
    const due = new Date(inv.dueDate);
    const daysPast = Math.max(0, Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)));
    if (daysPast <= 30) bucket0to30Paise += inv.balancePaise;
    else if (daysPast <= 60) bucket31to60Paise += inv.balancePaise;
    else if (daysPast <= 90) bucket61to90Paise += inv.balancePaise;
    else bucket90PlusPaise += inv.balancePaise;
  }

  return {
    totalOutstandingPaise,
    bucket0to30Paise,
    bucket31to60Paise,
    bucket61to90Paise,
    bucket90PlusPaise,
  };
}

export async function generateEmiInstalmentInvoice(
  emiId: string,
  instalmentId: string,
  issueAsDraft = true
): Promise<{ invoiceId: string }> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: string | null; error: { message: string } | null }>;
  }).rpc("generate_emi_instalment_invoice_atomic", {
    p_emi_id: emiId,
    p_instalment_id: instalmentId,
    p_issue_as_draft: issueAsDraft,
  });
  if (error || !data) {
    throw new Error(error?.message || "Failed to generate EMI instalment invoice.");
  }
  await recordAudit({
    action: "GENERATE_EMI_INSTALMENT_INVOICE",
    entityType: "EMI_PLAN",
    entityId: emiId,
    metadata: { instalmentId, invoiceId: data, issueAsDraft },
  });
  return { invoiceId: data };
}

export async function recordEmiInstalmentCollection(input: {
  emiId: string;
  instalmentId: string;
  paymentMode: "BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE";
  paymentDate?: string;
  referenceNote?: string;
}): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { data: plan } = await supabase.from("emi_plans").select("*").eq("id", input.emiId).single();
  const { data: inst } = await supabase.from("emi_instalments").select("*").eq("id", input.instalmentId).single();
  if (!plan || !inst) throw new Error("EMI plan or instalment not found.");
  const p = plan as { id: string; customer_id: string; business_division: string };
  const i = inst as { id: string; amount_paise: number; status: string };
  if (i.status === "PAID") throw new Error("Instalment is already marked PAID.");

  // Ensure an eligible non-draft invoice exists for this instalment
  const { invoiceId } = await generateEmiInstalmentInvoice(p.id, i.id, false);
  const payDate = input.paymentDate || new Date().toISOString().slice(0, 10);

  const { error: payErr } = await (supabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  }).rpc("record_payment_atomic", {
    p_invoice_id: invoiceId,
    p_customer_id: p.customer_id,
    p_business_division: p.business_division,
    p_amount_paise: i.amount_paise,
    p_payment_mode: input.paymentMode,
    p_payment_date: payDate,
    p_reference_note: input.referenceNote || "EMI instalment collection",
    p_allocation_type: "EMI_INSTALLMENT",
    p_idempotency_key: `emi-inst-${i.id}`,
  });
  if (payErr) throw new Error(payErr.message);

  await supabase
    .from("emi_instalments")
    .update({ status: "PAID", paid_date: payDate } as never)
    .eq("id", i.id);

  // Check if all instalments are now PAID -> mark EMI plan COMPLETED
  const { data: remaining } = await supabase
    .from("emi_instalments")
    .select("id")
    .eq("emi_id", p.id)
    .neq("status", "PAID");
  if (!remaining || remaining.length === 0) {
    await supabase.from("emi_plans").update({ status: "COMPLETED" } as never).eq("id", p.id);
  }
}

export async function amendEmiSchedule(input: {
  emiId: string;
  reason: string;
  updates: { instalmentId: string; dueDate: string; amountPaise: number }[];
}): Promise<void> {
  const { session, supabase } = await requireAdminSession();
  if (!input.reason?.trim()) throw new Error("Audit reason is required to amend an EMI schedule.");

  const { data: plan } = await supabase.from("emi_plans").select("*").eq("id", input.emiId).single();
  if (!plan) throw new Error("EMI plan not found.");
  if ((plan as { status: string }).status === "COMPLETED") {
    throw new Error("Completed EMI plans cannot be amended.");
  }

  const { data: allInsts } = await supabase
    .from("emi_instalments")
    .select("*")
    .eq("emi_id", input.emiId)
    .order("instalment_number");

  const rows = (allInsts || []) as { id: string; status: string; amount_paise: number; due_date: string }[];
  const updateMap = new Map(input.updates.map((u) => [u.instalmentId, u]));

  const editableRows = rows.filter((r) => r.status !== "PAID");
  const oldEditableTotal = editableRows.reduce((s, r) => s + Number(r.amount_paise), 0);
  const newEditableTotal = editableRows.reduce((s, r) => {
    const u = updateMap.get(r.id);
    return s + (u ? u.amountPaise : Number(r.amount_paise));
  }, 0);

  if (newEditableTotal !== oldEditableTotal) {
    throw new Error(
      `Amended future instalment total (${newEditableTotal} paise) must equal remaining unbilled schedule total (${oldEditableTotal} paise).`
    );
  }

  for (const r of editableRows) {
    const u = updateMap.get(r.id);
    if (!u) continue;
    if (u.amountPaise <= 0) throw new Error("Instalment amount must be positive.");
    await supabase
      .from("emi_instalments")
      .update({ due_date: u.dueDate, amount_paise: u.amountPaise } as never)
      .eq("id", r.id)
      .neq("status", "PAID");
  }

  await recordAudit({
    action: "AMEND_EMI_SCHEDULE",
    entityType: "EMI_PLAN",
    entityId: input.emiId,
    metadata: {
      actor: session.profile.email,
      reason: input.reason.trim(),
      oldSchedule: editableRows.map((r) => ({ id: r.id, dueDate: r.due_date, amountPaise: r.amount_paise })),
      newSchedule: input.updates,
    },
  });
}

export async function settleEmiEarly(input: {
  emiId: string;
  paymentMode: "BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE";
  paymentDate?: string;
  referenceNote?: string;
}): Promise<number> {
  const { session, supabase } = await requireAdminSession();
  const { data: unpaid } = await supabase
    .from("emi_instalments")
    .select("id")
    .eq("emi_id", input.emiId)
    .neq("status", "PAID")
    .order("instalment_number");

  const list = (unpaid || []) as { id: string }[];
  if (list.length === 0) throw new Error("No unpaid EMI instalments remaining.");

  for (const inst of list) {
    await recordEmiInstalmentCollection({
      emiId: input.emiId,
      instalmentId: inst.id,
      paymentMode: input.paymentMode,
      paymentDate: input.paymentDate,
      referenceNote: input.referenceNote || "Early EMI settlement",
    });
  }

  await recordAudit({
    action: "EARLY_SETTLE_EMI",
    entityType: "EMI_PLAN",
    entityId: input.emiId,
    metadata: {
      actor: session.profile.email,
      settledInstalments: list.length,
      paymentMode: input.paymentMode,
      referenceNote: input.referenceNote || null,
    },
  });

  return list.length;
}
