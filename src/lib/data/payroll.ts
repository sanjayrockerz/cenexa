"use server";

import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { getMfaGuardFailure, type MfaGuardedResult } from "@/lib/auth/mfa-result";
import { recordAudit } from "./audit";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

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
  payoutMethod: "BANK_TRANSFER" | "CASH";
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
  workerEngagementType?: "FULL_TIME" | "CONTRACT";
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

const payrollListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  projectId: z.string().uuid().optional(),
  entryType: z.enum(["ALL", "SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADVANCE_GIVEN", "ADVANCE_RECOVERY", "ADJUSTMENT", "PAYOUT"]).optional(),
  query: z.string().max(200).optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type PayrollListOptions = z.infer<typeof payrollListSchema>;

export async function getPayrollLedgerPage(input: PayrollListOptions = {}): Promise<{ entries: WorkerPayrollEntryEntity[]; total: number; totalPages: number }> {
  const options = payrollListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { entries: [], total: 0, totalPages: 1 };
  let workerIds: string[] = [], projectIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [workers, projects] = await Promise.all([
      supabase.from("workers").select("id").or(`full_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("projects").select("id").or(`name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
    ]);
    if (workers.error || projects.error) throw new Error("Unable to search payroll workers or projects.");
    if ((workers.data?.length || 0) > 200 || (projects.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    workerIds = (workers.data || []).map((row) => String(row.id));
    projectIds = (projects.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("worker_payroll_ledger").select("*", { count: "exact" }).order("entry_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.projectId) query = query.eq("project_id", options.projectId);
  if (options.entryType && options.entryType !== "ALL") query = query.eq("entry_type", options.entryType);
  if (options.dateFrom) query = query.gte("entry_date", options.dateFrom);
  if (options.dateTo) query = query.lte("entry_date", options.dateTo);
  if (search) {
    const clauses = [`entry_code.ilike.%${search}%`, `reference_note.ilike.%${search}%`, `notes.ilike.%${search}%`];
    if (workerIds.length) clauses.push(`worker_id.in.(${workerIds.join(",")})`);
    if (projectIds.length) clauses.push(`project_id.in.(${projectIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch payroll entries: ${error.message}`);
  const rows = (data || []) as Record<string, unknown>[];
  const rowWorkerIds = [...new Set(rows.map((row) => String(row.worker_id)))];
  const rowProjectIds = [...new Set(rows.flatMap((row) => row.project_id ? [String(row.project_id)] : []))];
  const [workers, projects] = await Promise.all([
    rowWorkerIds.length ? supabase.from("workers").select("id, full_name, status").in("id", rowWorkerIds) : Promise.resolve({ data: [], error: null }),
    rowProjectIds.length ? supabase.from("projects").select("id, name").in("id", rowProjectIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (workers.error || projects.error) throw new Error("Unable to load payroll worker or project details.");
  const workerMap = new Map((workers.data || []).map((worker) => [String(worker.id), worker]));
  const projectMap = new Map((projects.data || []).map((project) => [String(project.id), String(project.name)]));
  const entries = rows.map((row): WorkerPayrollEntryEntity => {
    const worker = workerMap.get(String(row.worker_id));
    return { id: String(row.id), entryCode: String(row.entry_code), workerId: String(row.worker_id), workerName: worker?.full_name || "Unknown Worker", workerStatus: worker?.status || "Unknown", projectId: row.project_id ? String(row.project_id) : undefined, projectName: row.project_id ? projectMap.get(String(row.project_id)) : undefined, businessDivision: String(row.business_division) as WorkerPayrollEntryEntity["businessDivision"], entryType: String(row.entry_type) as PayrollEntryType, periodMonth: row.period_month ? String(row.period_month) : undefined, amountPaise: Number(row.amount_paise || 0), paymentMethod: row.payment_method ? String(row.payment_method) : undefined, referenceNote: row.reference_note ? String(row.reference_note) : undefined, notes: row.notes ? String(row.notes) : undefined, actorEmail: row.actor_email ? String(row.actor_email) : undefined, entryDate: String(row.entry_date), createdAt: String(row.created_at) };
  });
  const total = count ?? 0;
  return { entries, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getPayrollLedgerForExport(input: PayrollListOptions = {}): Promise<WorkerPayrollEntryEntity[]> {
  const first = await getPayrollLedgerPage({ ...input, page: 1, limit: 200 });
  const result = [...first.entries];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getPayrollLedgerPage({ ...input, page, limit: 200 })).entries);
  return result;
}

const compConfigSchema = z.object({
  workerId: z.string().min(1),
  effectiveFrom: z.string().min(4),
  monthlySalaryPaise: z.number().int().min(0),
  projectCompensationPaise: z.number().int().min(0).default(0),
  fixedIncentivePaise: z.number().int().min(0).default(0),
  percentageIncentive: z.number().min(0).max(100).default(0),
  approvedTerms: z.string().optional(),
  payoutMethod: z.enum(["BANK_TRANSFER", "CASH"]).default("BANK_TRANSFER"),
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
  paymentMethod: z.enum(["BANK_TRANSFER", "CASH", "INTERNAL_RECOVERY"]).optional(),
  referenceNote: z.string().optional(),
  notes: z.string().optional(),
  entryDate: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

function mapWorkerCompConfig(r: Record<string, unknown>): WorkerCompConfigEntity {
  return {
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
  };
}

export async function getWorkerCompensationHistory(
  workerId: string
): Promise<MfaGuardedResult<WorkerCompConfigEntity[]>> {
  const { supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  const mfaFailure = getMfaGuardFailure(mfa);
  if (mfaFailure) return mfaFailure;

  const { data, error } = await supabase
    .from("worker_compensation_configs")
    .select("*")
    .eq("worker_id", workerId)
    .order("effective_from", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch worker compensation history: ${error.message}`);
  }

  return { ok: true, data: ((data || []) as Record<string, unknown>[]).map(mapWorkerCompConfig) };
}

export async function upsertWorkerCompensationConfig(
  input: z.input<typeof compConfigSchema>
): Promise<MfaGuardedResult<WorkerCompConfigEntity>> {
  const parsed = compConfigSchema.parse(input);
  const { session, supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  const mfaFailure = getMfaGuardFailure(mfa);
  if (mfaFailure) return mfaFailure;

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

  return { ok: true, data: mapWorkerCompConfig(data as Record<string, unknown>) };
}

export async function getWorkerPayrollLedger(options?: {
  workerId?: string;
  projectId?: string;
  projectIds?: string[];
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
}): Promise<WorkerPayrollEntryEntity[]> {
  const { supabase } = await requireAdminSession();
  const filterProjectIds = [...new Set((options?.projectIds || []).filter(Boolean))];
  if (options?.projectIds && filterProjectIds.length === 0) return [];

  let query = supabase
    .from("worker_payroll_ledger")
    .select("*")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (options?.workerId) {
    query = query.eq("worker_id", options.workerId);
  }
  if (options?.projectId) {
    query = query.eq("project_id", options.projectId);
  }
  if (filterProjectIds.length) {
    query = query.in("project_id", filterProjectIds);
  }
  if (options?.division && options.division !== "COMBINED") {
    query = query.eq("business_division", options.division);
  }

  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 200) {
    const result = await query.range(offset, offset + 199);
    if (result.error) throw new Error(`Failed to fetch worker payroll ledger: ${result.error.message}`);
    const batch = (result.data || []) as Record<string, unknown>[];
    rows.push(...batch);
    if (batch.length < 200) break;
  }
  const workerIds = [...new Set(rows.map((row) => String(row.worker_id)))];
  const projectIds = [...new Set(rows.flatMap((row) => row.project_id ? [String(row.project_id)] : []))];
  const chunks = (ids: string[]) => Array.from({ length: Math.ceil(ids.length / 200) }, (_, index) => ids.slice(index * 200, index * 200 + 200));
  const [workerResults, projectResults] = await Promise.all([
    Promise.all(chunks(workerIds).map((ids) => supabase.from("workers").select("id, full_name, status, engagement_type").in("id", ids))),
    Promise.all(chunks(projectIds).map((ids) => supabase.from("projects").select("id, name").in("id", ids))),
  ]);
  if (workerResults.some((result) => result.error) || projectResults.some((result) => result.error)) throw new Error("Failed to load payroll worker or project details.");
  const wrkRows = workerResults.flatMap((result) => result.data || []);
  const prjRows = projectResults.flatMap((result) => result.data || []);

  const wrkMap = new Map<string, { full_name: string; status: string; engagement_type: string }>();
  for (const w of (wrkRows || []) as { id: string; full_name: string; status: string; engagement_type: string }[]) {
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
      workerStatus: w?.status || "Unknown",
      workerEngagementType: w?.engagement_type === "CONTRACT" ? "CONTRACT" : "FULL_TIME",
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

  const getAllWorkers = async () => {
    const rows: { id: string; code: string; full_name: string; status: string }[] = [];
    for (let offset = 0; ; offset += 200) {
      const result = await supabase.from("workers").select("id, code, full_name, status").order("code").order("id").range(offset, offset + 199);
      if (result.error) throw new Error(`Failed to load payroll workers: ${result.error.message}`);
      rows.push(...(result.data || []));
      if ((result.data?.length || 0) < 200) break;
    }
    return rows;
  };
  const getAllCompensation = async () => {
    const rows: { worker_id: string; monthly_salary_paise: number }[] = [];
    for (let offset = 0; ; offset += 200) {
      const result = await supabase.from("worker_compensation").select("worker_id, monthly_salary_paise").order("worker_id").range(offset, offset + 199);
      if (result.error) throw new Error(`Failed to load payroll compensation: ${result.error.message}`);
      rows.push(...(result.data || []));
      if ((result.data?.length || 0) < 200) break;
    }
    return rows;
  };
  const [wrkRows, compRows, entries] = await Promise.all([getAllWorkers(), getAllCompensation(), getWorkerPayrollLedger({ division })]);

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
): Promise<MfaGuardedResult<WorkerPayrollEntryEntity>> {
  const parsed = ledgerEntrySchema.parse(input);
  const { session, supabase } = await requireAdminSession();
  const mfa = await requireMfaStepUpIfEnrolled();
  const mfaFailure = getMfaGuardFailure(mfa);
  if (mfaFailure) return mfaFailure;

  const entryDate = parsed.entryDate || new Date().toISOString().split("T")[0];

  const { data: newId, error } = await supabase.rpc("record_payroll_entry_atomic", {
    p_worker_id: parsed.workerId,
    p_project_id: parsed.projectId || null,
    p_business_division: parsed.businessDivision,
    p_entry_type: parsed.entryType,
    p_period_month: parsed.periodMonth || null,
    p_amount_paise: parsed.amountPaise,
    p_payment_method: parsed.paymentMethod || null,
    p_reference_note: parsed.referenceNote?.trim() || null,
    p_notes: parsed.notes?.trim() || null,
    p_idempotency_key: parsed.idempotencyKey || null,
    p_actor_email: session.profile.email,
    p_entry_date: entryDate,
  } as never);

  if (error || !newId) {
    throw new Error(error?.message || "Failed to record payroll ledger entry.");
  }

  const id = String(newId);
  await recordAudit({
    action: `PAYROLL_${parsed.entryType}`,
    entityType: "WORKER",
    entityId: parsed.workerId,
    metadata: { amountPaise: parsed.amountPaise, entryType: parsed.entryType },
  });

  const all = await getWorkerPayrollLedger({ workerId: parsed.workerId });
  return { ok: true, data: all.find((e) => e.id === id)! };
}
