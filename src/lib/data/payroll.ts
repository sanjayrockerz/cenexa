"use server";

import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

export interface WorkerCompConfigEntity {
  id: string;
  workerId: string;
  effectiveFrom: string;
  effectiveTo?: string;
  monthlySalaryPaise: number;
  projectCompensationPaise: number;
  fixedIncentivePaise: number;
  percentageIncentive: number;
  approvedTerms?: string;
  payoutMethod: "BANK_TRANSFER" | "UPI" | "CHEQUE" | "CASH";
  bankAccountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  isCurrent: boolean;
  createdBy?: string;
  createdAt: string;
}

export type PayrollEntryType =
  | "SALARY_ACCRUAL"
  | "PROJECT_COMPENSATION"
  | "INCENTIVE_ACCRUAL"
  | "ADVANCE_GIVEN"
  | "ADVANCE_RECOVERY"
  | "ADJUSTMENT"
  | "PAYOUT";

export interface WorkerPayrollEntryEntity {
  id: string;
  entryCode: string;
  workerId: string;
  workerName: string;
  workerStatus: string;
  projectId?: string;
  projectName?: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
  entryType: PayrollEntryType;
  periodMonth?: string;
  amountPaise: number;
  paymentMethod?: string;
  referenceNote?: string;
  notes?: string;
  actorEmail?: string;
  entryDate: string;
  createdAt: string;
}

export interface WorkerPayrollSummary {
  workerId: string;
  workerCode: string;
  workerName: string;
  workerStatus: string;
  configuredSalaryPaise: number;
  earnedCompensationPaise: number;
  actualPayoutPaise: number;
  workerAdvancePaise: number;
  advanceRecoveryPaise: number;
  outstandingAdvancePaise: number;
  outstandingLiabilityPaise: number;
}

const compConfigSchema = z.object({
  workerId: z.string().min(1),
  effectiveFrom: z.string().min(4),
  monthlySalaryPaise: z.number().int().min(0),
  projectCompensationPaise: z.number().int().min(0).default(0),
  fixedIncentivePaise: z.number().int().min(0).default(0),
  percentageIncentive: z.number().min(0).max(100).default(0),
  approvedTerms: z.string().optional(),
  payoutMethod: z.enum(["BANK_TRANSFER", "UPI", "CHEQUE", "CASH"]).default("BANK_TRANSFER"),
  bankAccountHolder: z.string().optional(),
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  ifscCode: z.string().optional(),
  upiId: z.string().optional(),
});

const ledgerEntrySchema = z.object({
  workerId: z.string().min(1),
  projectId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT", "SHARED"]).default("WEB_DEV"),
  entryType: z.enum([
    "SALARY_ACCRUAL",
    "PROJECT_COMPENSATION",
    "INCENTIVE_ACCRUAL",
    "ADVANCE_GIVEN",
    "ADVANCE_RECOVERY",
    "ADJUSTMENT",
    "PAYOUT",
  ]),
  periodMonth: z.string().optional(),
  amountPaise: z.number().int().positive("Amount must be greater than zero"),
  paymentMethod: z.enum(["BANK_TRANSFER", "UPI", "CHEQUE", "CASH", "INTERNAL_RECOVERY"]).optional(),
  referenceNote: z.string().optional(),
  notes: z.string().optional(),
  entryDate: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export async function getWorkerCompensationHistory(
  workerId: string
): Promise<WorkerCompConfigEntity[]> {
  const { supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  if (!mfa.allowed) {
    throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
  }

  const { data, error } = await supabase
    .from("worker_compensation_configs")
    .select("*")
    .eq("worker_id", workerId)
    .order("effective_from", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch worker compensation history: ${error.message}`);
  }

  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    workerId: String(r.worker_id),
    effectiveFrom: String(r.effective_from),
    effectiveTo: r.effective_to ? String(r.effective_to) : undefined,
    monthlySalaryPaise: Number(r.monthly_salary_paise || 0),
    projectCompensationPaise: Number(r.project_compensation_paise || 0),
    fixedIncentivePaise: Number(r.fixed_incentive_paise || 0),
    percentageIncentive: Number(r.percentage_incentive || 0),
    approvedTerms: r.approved_terms ? String(r.approved_terms) : undefined,
    payoutMethod: String(r.payout_method || "BANK_TRANSFER") as WorkerCompConfigEntity["payoutMethod"],
    bankAccountHolder: r.bank_account_holder ? String(r.bank_account_holder) : undefined,
    bankName: r.bank_name ? String(r.bank_name) : undefined,
    accountNumber: r.account_number ? String(r.account_number) : undefined,
    ifscCode: r.ifsc_code ? String(r.ifsc_code) : undefined,
    upiId: r.upi_id ? String(r.upi_id) : undefined,
    isCurrent: Boolean(r.is_current),
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function upsertWorkerCompensationConfig(
  input: z.input<typeof compConfigSchema>
): Promise<WorkerCompConfigEntity> {
  const parsed = compConfigSchema.parse(input);
  const { session, supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  if (!mfa.allowed) {
    throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
  }

  // Close previous current configuration without deleting historical terms
  await supabase
    .from("worker_compensation_configs")
    .update({
      is_current: false,
      effective_to: parsed.effectiveFrom,
    } as never)
    .eq("worker_id", parsed.workerId)
    .eq("is_current", true);

  const { data, error } = await supabase
    .from("worker_compensation_configs")
    .insert({
      worker_id: parsed.workerId,
      effective_from: parsed.effectiveFrom,
      monthly_salary_paise: parsed.monthlySalaryPaise,
      project_compensation_paise: parsed.projectCompensationPaise,
      fixed_incentive_paise: parsed.fixedIncentivePaise,
      percentage_incentive: parsed.percentageIncentive,
      approved_terms: parsed.approvedTerms?.trim() || null,
      payout_method: parsed.payoutMethod,
      bank_account_holder: parsed.bankAccountHolder?.trim() || null,
      bank_name: parsed.bankName?.trim() || null,
      account_number: parsed.accountNumber?.trim() || null,
      ifsc_code: parsed.ifscCode?.trim() || null,
      upi_id: parsed.upiId?.trim() || null,
      is_current: true,
      created_by: session.profile.email,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to save worker compensation configuration.");
  }

  // Sync summary row in worker_compensation
  await supabase.from("worker_compensation").upsert(
    {
      worker_id: parsed.workerId,
      monthly_salary_paise: parsed.monthlySalaryPaise,
      project_rate_paise: parsed.projectCompensationPaise,
      incentive_percentage: parsed.percentageIncentive,
      payout_method: parsed.payoutMethod === "CASH" ? "BANK_TRANSFER" : parsed.payoutMethod,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "worker_id" }
  );

  await recordAudit({
    action: "CONFIGURE_WORKER_COMPENSATION",
    entityType: "WORKER",
    entityId: parsed.workerId,
    metadata: {
      effectiveFrom: parsed.effectiveFrom,
      monthlySalaryPaise: parsed.monthlySalaryPaise,
      projectCompensationPaise: parsed.projectCompensationPaise,
    },
  });

  const history = await getWorkerCompensationHistory(parsed.workerId);
  return history[0];
}

export async function getWorkerPayrollLedger(options?: {
  workerId?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
}): Promise<WorkerPayrollEntryEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("worker_payroll_ledger")
    .select("*")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (options?.workerId) {
    query = query.eq("worker_id", options.workerId);
  }
  if (options?.division && options.division !== "COMBINED") {
    query = query.eq("business_division", options.division);
  }

  const [{ data: rows, error }, { data: wrkRows }, { data: prjRows }] = await Promise.all([
    query,
    supabase.from("workers").select("id, full_name, status"),
    supabase.from("projects").select("id, name"),
  ]);

  if (error) {
    throw new Error(`Failed to fetch worker payroll ledger: ${error.message}`);
  }

  const wrkMap = new Map<string, { full_name: string; status: string }>();
  for (const w of (wrkRows || []) as { id: string; full_name: string; status: string }[]) {
    wrkMap.set(w.id, w);
  }
  const prjMap = new Map<string, string>(
    ((prjRows || []) as { id: string; name: string }[]).map((p) => [p.id, p.name])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => {
    const w = wrkMap.get(String(r.worker_id));
    return {
      id: String(r.id),
      entryCode: String(r.entry_code),
      workerId: String(r.worker_id),
      workerName: w?.full_name || "Unknown Worker",
      workerStatus: w?.status || "ACTIVE",
      projectId: r.project_id ? String(r.project_id) : undefined,
      projectName: r.project_id ? prjMap.get(String(r.project_id)) : undefined,
      businessDivision: String(r.business_division) as WorkerPayrollEntryEntity["businessDivision"],
      entryType: String(r.entry_type) as PayrollEntryType,
      periodMonth: r.period_month ? String(r.period_month) : undefined,
      amountPaise: Number(r.amount_paise || 0),
      paymentMethod: r.payment_method ? String(r.payment_method) : undefined,
      referenceNote: r.reference_note ? String(r.reference_note) : undefined,
      notes: r.notes ? String(r.notes) : undefined,
      actorEmail: r.actor_email ? String(r.actor_email) : undefined,
      entryDate: String(r.entry_date),
      createdAt: String(r.created_at),
    };
  });
}

export async function getWorkerPayrollSummaries(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<WorkerPayrollSummary[]> {
  const { supabase } = await requireAdminSession();

  const [{ data: wrkRows }, { data: compRows }, entries] = await Promise.all([
    supabase.from("workers").select("id, code, full_name, status").order("code"),
    supabase.from("worker_compensation").select("worker_id, monthly_salary_paise"),
    getWorkerPayrollLedger({ division }),
  ]);

  const compMap = new Map<string, number>(
    ((compRows || []) as { worker_id: string; monthly_salary_paise: number }[]).map((c) => [
      c.worker_id,
      Number(c.monthly_salary_paise || 0),
    ])
  );

  return ((wrkRows || []) as { id: string; code: string; full_name: string; status: string }[]).map((w) => {
    const wEntries = entries.filter((e) => e.workerId === w.id);
    const earned = wEntries
      .filter((e) =>
        ["SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADJUSTMENT"].includes(
          e.entryType
        )
      )
      .reduce((s, e) => s + e.amountPaise, 0);
    const payouts = wEntries
      .filter((e) => e.entryType === "PAYOUT")
      .reduce((s, e) => s + e.amountPaise, 0);
    const advancesGiven = wEntries
      .filter((e) => e.entryType === "ADVANCE_GIVEN")
      .reduce((s, e) => s + e.amountPaise, 0);
    const advanceRecovery = wEntries
      .filter((e) => e.entryType === "ADVANCE_RECOVERY")
      .reduce((s, e) => s + e.amountPaise, 0);

    return {
      workerId: w.id,
      workerCode: w.code,
      workerName: w.full_name,
      workerStatus: w.status,
      configuredSalaryPaise: compMap.get(w.id) || 0,
      earnedCompensationPaise: earned,
      actualPayoutPaise: payouts,
      workerAdvancePaise: advancesGiven,
      advanceRecoveryPaise: advanceRecovery,
      outstandingAdvancePaise: Math.max(0, advancesGiven - advanceRecovery),
      outstandingLiabilityPaise: Math.max(0, earned - payouts - advanceRecovery),
    };
  });
}

export async function recordPayrollEntry(
  input: z.input<typeof ledgerEntrySchema>
): Promise<WorkerPayrollEntryEntity> {
  const parsed = ledgerEntrySchema.parse(input);
  const { session, supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  if (!mfa.allowed) {
    throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
  }

  // Idempotency deduplication
  if (parsed.idempotencyKey) {
    const { data: existing } = await supabase
      .from("worker_payroll_ledger")
      .select("id")
      .eq("idempotency_key", parsed.idempotencyKey)
      .maybeSingle();
    if (existing) {
      const all = await getWorkerPayrollLedger({ workerId: parsed.workerId });
      return all.find((e) => e.id === String((existing as { id: string }).id))!;
    }
  }

  // Validate liability / advance balance before PAYOUT or ADVANCE_RECOVERY
  if (parsed.entryType === "PAYOUT" || parsed.entryType === "ADVANCE_RECOVERY") {
    const summaries = await getWorkerPayrollSummaries();
    const sum = summaries.find((s) => s.workerId === parsed.workerId);
    if (!sum) {
      throw new Error("Worker not found.");
    }
    if (parsed.amountPaise > sum.outstandingLiabilityPaise) {
      throw new Error(
        `Amount (${parsed.amountPaise} paise) exceeds worker outstanding payable liability (${sum.outstandingLiabilityPaise} paise).`
      );
    }
    if (parsed.entryType === "ADVANCE_RECOVERY" && parsed.amountPaise > sum.outstandingAdvancePaise) {
      throw new Error(
        `Advance recovery (${parsed.amountPaise} paise) exceeds worker unrecovered advance balance (${sum.outstandingAdvancePaise} paise).`
      );
    }
  }

  const entryCode = await generateNextCode(supabase, "worker_payroll_ledger", "entry_code", "PAYL-");
  const entryDate = parsed.entryDate || new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("worker_payroll_ledger")
    .insert({
      entry_code: entryCode,
      worker_id: parsed.workerId,
      project_id: parsed.projectId || null,
      business_division: parsed.businessDivision,
      entry_type: parsed.entryType,
      period_month: parsed.periodMonth || null,
      amount_paise: parsed.amountPaise,
      payment_method: parsed.paymentMethod || null,
      reference_note: parsed.referenceNote?.trim() || null,
      notes: parsed.notes?.trim() || null,
      idempotency_key: parsed.idempotencyKey || null,
      actor_email: session.profile.email,
      entry_date: entryDate,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505" && parsed.idempotencyKey) {
      const all = await getWorkerPayrollLedger({ workerId: parsed.workerId });
      return all[0];
    }
    throw new Error(error?.message || "Failed to record payroll ledger entry.");
  }

  const id = String((data as { id: string }).id);
  await recordAudit({
    action: `PAYROLL_${parsed.entryType}`,
    entityType: "WORKER",
    entityId: parsed.workerId,
    metadata: { entryCode, amountPaise: parsed.amountPaise, entryType: parsed.entryType },
  });

  const all = await getWorkerPayrollLedger({ workerId: parsed.workerId });
  return all.find((e) => e.id === id)!;
}
