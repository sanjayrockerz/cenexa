"use server";

import { z } from "zod";
import type { WorkerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { recordAudit } from "./audit";

type BusinessDivisionCode = "WEB_DEV" | "DIGITAL_MKT";

const workerCompensationSchema = z.object({
  monthlySalaryPaise: z.number().int().min(0).optional(),
  monthlySalaryRupees: z.number().min(0).optional(),
  projectRatePaise: z.number().int().min(0).optional(),
  projectRateRupees: z.number().min(0).optional(),
  incentivePercentage: z.number().min(0).max(100),
  payoutMethod: z.enum(["BANK_TRANSFER", "UPI", "CASH", "CHEQUE"]).optional(),
});

const workerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  phone: z.string().min(6, "Valid phone number is required"),
  email: z.string().email("Valid email address is required"),
  address: z.string().optional(),
  joiningDate: z.string().min(4, "Joining date is required"),
  designation: z.string().min(2, "Designation is required"),
  engagementType: z.enum(["FULL_TIME", "CONTRACT", "PART_TIME", "INTERN"]),
  status: z.enum(["ACTIVE", "INACTIVE", "ON_LEAVE", "ARCHIVED"]).optional(),
  businessDivisions: z
    .array(z.enum(["WEB_DEV", "DIGITAL_MKT"]))
    .min(1, "Select at least one business division"),
  compensation: workerCompensationSchema.optional(),
  notes: z.string().optional(),
});

export type WorkerInput = z.infer<typeof workerSchema>;

function mapWorkerRow(
  row: Record<string, unknown>,
  divisions: BusinessDivisionCode[],
  compRow?: Record<string, unknown> | null
): WorkerEntity {
  return {
    id: String(row.id),
    code: String(row.code),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email),
    address: row.address ? String(row.address) : undefined,
    joiningDate: String(row.joining_date),
    designation: String(row.designation),
    engagementType: String(row.engagement_type) as WorkerEntity["engagementType"],
    businessDivisions: divisions.length > 0 ? divisions : ["WEB_DEV"],
    status: (row.status || "ACTIVE") as WorkerEntity["status"],
    compensation: compRow
      ? {
          workerId: String(row.id),
          monthlySalaryPaise: Number(compRow.monthly_salary_paise || 0),
          projectRatePaise: Number(compRow.project_rate_paise || 0),
          incentivePercentage: Number(compRow.incentive_percentage || 0),
          payoutMethod: (compRow.payout_method || "BANK_TRANSFER") as
            | "BANK_TRANSFER"
            | "UPI"
            | "CHEQUE",
        }
      : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function getWorkers(options?: {
  search?: string;
  query?: string;
  division?: BusinessDivisionCode | "ALL" | "COMBINED";
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL";
  includeCompensation?: boolean;
}): Promise<WorkerEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("workers")
    .select("*")
    .order("created_at", { ascending: false });

  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch workers: ${error.message}`);
  }

  const { data: divRows } = await supabase
    .from("worker_business_divisions")
    .select("worker_id, division_code");

  const divMap = new Map<string, BusinessDivisionCode[]>();
  for (const d of (divRows || []) as { worker_id: string; division_code: BusinessDivisionCode }[]) {
    const arr = divMap.get(d.worker_id) || [];
    arr.push(d.division_code);
    divMap.set(d.worker_id, arr);
  }

  const compMap = new Map<string, Record<string, unknown>>();
  if (options?.includeCompensation) {
    const mfa = await requireMfaStepUpIfEnrolled();
    if (!mfa.allowed) {
      throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
    }
    const { data: compRows } = await supabase.from("worker_compensation").select("*");
    for (const c of (compRows || []) as Record<string, unknown>[]) {
      compMap.set(String(c.worker_id), c);
    }
  }

  let list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapWorkerRow(
      r,
      divMap.get(String(r.id)) || [],
      options?.includeCompensation ? compMap.get(String(r.id)) : null
    )
  );

  if (options?.division && options.division !== "ALL" && options.division !== "COMBINED") {
    list = list.filter((w) => w.businessDivisions.includes(options.division as BusinessDivisionCode));
  }

  const searchTerm = options?.search || options?.query;
  if (searchTerm) {
    const q = searchTerm.toLowerCase();
    list = list.filter(
      (w) =>
        w.fullName.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.designation.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q)
    );
  }

  return list;
}

export async function getWorkerById(
  id: string,
  includeCompensation = false
): Promise<WorkerEntity | null> {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("workers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch worker: ${error.message}`);
  }
  if (!data) return null;

  const { data: divRows } = await supabase
    .from("worker_business_divisions")
    .select("division_code")
    .eq("worker_id", id);

  const divs = ((divRows || []) as { division_code: BusinessDivisionCode }[]).map(
    (d) => d.division_code
  );

  let compRow: Record<string, unknown> | null = null;
  if (includeCompensation) {
    const mfa = await requireMfaStepUpIfEnrolled();
    if (!mfa.allowed) {
      throw new Error(mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED");
    }
    const { data: c } = await supabase
      .from("worker_compensation")
      .select("*")
      .eq("worker_id", id)
      .maybeSingle();
    if (c) compRow = c as unknown as Record<string, unknown>;
  }

  return mapWorkerRow(data as Record<string, unknown>, divs, compRow);
}

export async function createWorker(
  input: WorkerInput
): Promise<{ success: boolean; worker?: WorkerEntity; error?: string }> {
  const parsed = workerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("workers")
    .insert({
      full_name: parsed.data.fullName.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      address: parsed.data.address?.trim() || null,
      joining_date: parsed.data.joiningDate,
      designation: parsed.data.designation.trim(),
      engagement_type: parsed.data.engagementType,
      status: "ACTIVE",
      notes: parsed.data.notes?.trim() || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to register worker." };
  }

  const workerId = String((data as { id: string }).id);
  await supabase.from("worker_business_divisions").insert(
    parsed.data.businessDivisions.map((d) => ({
      worker_id: workerId,
      division_code: d,
    })) as never
  );

  if (parsed.data.compensation) {
    const monthlyPaise =
      parsed.data.compensation.monthlySalaryPaise ??
      Math.round((parsed.data.compensation.monthlySalaryRupees || 0) * 100);
    const projectPaise =
      parsed.data.compensation.projectRatePaise ??
      Math.round((parsed.data.compensation.projectRateRupees || 0) * 100);
    await supabase.from("worker_compensation").insert({
      worker_id: workerId,
      monthly_salary_paise: monthlyPaise,
      project_rate_paise: projectPaise,
      incentive_percentage: parsed.data.compensation.incentivePercentage,
      payout_method: parsed.data.compensation.payoutMethod || "BANK_TRANSFER",
    } as never);
  }

  await recordAudit({
    action: "CREATE_WORKER",
    entityType: "WORKER",
    entityId: workerId,
    metadata: { code: String((data as { code: string }).code), fullName: parsed.data.fullName },
  });

  return {
    success: true,
    worker: (await getWorkerById(workerId, true)) || undefined,
  };
}

export async function updateWorker(
  id: string,
  input: Partial<WorkerInput>
): Promise<{ success: boolean; worker?: WorkerEntity; error?: string }> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.fullName !== undefined) patch.full_name = input.fullName.trim();
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.email !== undefined) patch.email = input.email.trim().toLowerCase();
  if (input.address !== undefined) patch.address = input.address.trim() || null;
  if (input.joiningDate !== undefined) patch.joining_date = input.joiningDate;
  if (input.designation !== undefined) patch.designation = input.designation.trim();
  if (input.engagementType !== undefined) patch.engagement_type = input.engagementType;
  if (input.notes !== undefined) patch.notes = input.notes.trim() || null;

  const { error } = await supabase.from("workers").update(patch as never).eq("id", id);
  if (error) {
    return { success: false, error: error.message };
  }

  if (input.businessDivisions && input.businessDivisions.length > 0) {
    await supabase.from("worker_business_divisions").delete().eq("worker_id", id);
    await supabase.from("worker_business_divisions").insert(
      input.businessDivisions.map((d) => ({
        worker_id: id,
        division_code: d,
      })) as never
    );
  }

  if (input.compensation) {
    const monthlyPaise =
      input.compensation.monthlySalaryPaise ??
      Math.round((input.compensation.monthlySalaryRupees || 0) * 100);
    const projectPaise =
      input.compensation.projectRatePaise ??
      Math.round((input.compensation.projectRateRupees || 0) * 100);
    await supabase
      .from("worker_compensation")
      .upsert(
        {
          worker_id: id,
          monthly_salary_paise: monthlyPaise,
          project_rate_paise: projectPaise,
          incentive_percentage: input.compensation.incentivePercentage,
          payout_method: input.compensation.payoutMethod || "BANK_TRANSFER",
          updated_at: new Date().toISOString(),
        } as never,
        { onConflict: "worker_id" }
      );
  }

  await recordAudit({
    action: "UPDATE_WORKER",
    entityType: "WORKER",
    entityId: id,
    metadata: { updatedFields: Object.keys(input) },
  });

  return { success: true, worker: (await getWorkerById(id, true)) || undefined };
}

export async function getWorkerActiveResponsibilities(workerId: string): Promise<{
  customers: Array<{ id: string; code: string; companyName: string; role: string }>;
  projects: Array<{ id: string; code: string; name: string; status: string }>;
  agreements: Array<{ id: string; agreementCode: string; name: string; status: string }>;
}> {
  const { supabase } = await requireAdminSession();

  const [{ data: cusRows }, { data: prjRows }, { data: agRows }] = await Promise.all([
    supabase
      .from("customers")
      .select("id, code, company_name, original_acquisition_owner_id, account_manager_id, sales_representative_id")
      .or(`original_acquisition_owner_id.eq.${workerId},account_manager_id.eq.${workerId},sales_representative_id.eq.${workerId}`),
    supabase
      .from("projects")
      .select("id, code, name, status")
      .eq("project_manager_id", workerId)
      .not("status", "in", "(COMPLETED,CANCELLED)"),
    supabase
      .from("commercial_agreements")
      .select("id, agreement_code, name, status")
      .eq("responsible_worker_id", workerId)
      .in("status", ["DRAFT", "ACTIVE", "PAUSED"]),
  ]);

  const customers = ((cusRows || []) as Record<string, unknown>[]).map((c) => {
    const roles: string[] = [];
    if (c.original_acquisition_owner_id === workerId) roles.push("ACQUISITION_OWNER");
    if (c.account_manager_id === workerId) roles.push("ACCOUNT_MANAGER");
    if (c.sales_representative_id === workerId) roles.push("SALES_REPRESENTATIVE");
    return {
      id: String(c.id),
      code: String(c.code),
      companyName: String(c.company_name),
      role: roles.join(", "),
    };
  });

  const projects = ((prjRows || []) as Record<string, unknown>[]).map((p) => ({
    id: String(p.id),
    code: String(p.code),
    name: String(p.name),
    status: String(p.status),
  }));

  const agreements = ((agRows || []) as Record<string, unknown>[]).map((a) => ({
    id: String(a.id),
    agreementCode: String(a.agreement_code),
    name: String(a.name),
    status: String(a.status),
  }));

  return { customers, projects, agreements };
}

export async function setWorkerStatus(
  id: string,
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED"
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();

  if (status === "INACTIVE") {
    const deps = await getWorkerActiveResponsibilities(id);
    if (deps.customers.length > 0) {
      return { success: false, error: "Reassign all customer responsibilities before deactivation." };
    }
    if (deps.projects.length > 0) {
      return { success: false, error: "Reassign active project management before deactivation." };
    }
    if (deps.agreements.length > 0) {
      return { success: false, error: "Reassign active agreement ownership before deactivation." };
    }
  }

  const { error } = await supabase
    .from("workers")
    .update({ status, updated_at: new Date().toISOString() } as never)
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "SET_WORKER_STATUS",
    entityType: "WORKER",
    entityId: id,
    metadata: { status },
  });

  return { success: true };
}
