"use server";

import { z } from "zod";
import type { EmiPlanEntity, EmiInstalmentEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";
import { getInvoices } from "./invoices";

const createEmiPlanSchema = z.object({
  customerId: z.string().min(1),
  invoiceId: z.string().optional(),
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
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<EmiPlanEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("emi_plans").select("*").order("created_at", { ascending: false });
  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }

  const [{ data: rows, error }, { data: cusRows }, { data: instRows }] = await Promise.all([
    query,
    supabase.from("customers").select("id, company_name"),
    supabase.from("emi_instalments").select("*").order("instalment_number", { ascending: true }),
  ]);

  if (error) throw new Error(`Failed to fetch EMI plans: ${error.message}`);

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

  const planNumber = await generateNextCode(supabase, "emi_plans", "plan_number", "EMI-");
  let chargePaise = 0;
  if (parsed.chargeType === "FLAT_RUPEE" && parsed.chargeValue) {
    chargePaise = Math.round(parsed.chargeValue * 100);
  } else if (parsed.chargeType === "PERCENTAGE" && parsed.chargeValue) {
    chargePaise = Math.round((parsed.totalPrincipalPaise * parsed.chargeValue) / 100);
  }
  const financedPaise = Math.max(0, parsed.totalPrincipalPaise - parsed.downPaymentPaise + chargePaise);
  const instalmentAmountPaise = Math.ceil(financedPaise / parsed.durationMonths);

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
      amount_paise: instalmentAmountPaise,
      due_date: due.toISOString().split("T")[0],
      status: "PENDING",
    };
  });

  await supabase.from("emi_instalments").insert(instalments as never);

  await recordAudit({
    action: "CREATE_EMI_PLAN",
    entityType: "EMI_PLAN",
    entityId: planId,
    metadata: { planNumber, financedPaise, durationMonths: parsed.durationMonths },
  });

  const all = await getEmiPlans();
  return all.find((p) => p.id === planId)!;
}

export async function getCreditAgingReport(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<CreditAgingReport> {
  const invoices = await getInvoices({ division });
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
