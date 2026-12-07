"use server";

import { z } from "zod";
import type {
  ProjectEntity,
  ProjectServiceAssignment,
  ProjectWorkerAssignment,
  ProjectMilestoneItem,
} from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

type BusinessDivisionCode = "WEB_DEV" | "DIGITAL_MKT";
type BillingTimeline = "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";

const projectServiceInputSchema = z.object({
  serviceId: z.string().min(1),
  serviceName: z.string().optional(),
  agreedRatePaise: z.number().int().min(0).optional(),
  agreedRateRupees: z.number().min(0).optional(),
  quantity: z.number().int().min(1),
  billingTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
});

const projectSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  name: z.string().min(2, "Project name is required"),
  customerId: z.string().min(1, "Customer is required"),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  description: z.string().optional(),
  startDate: z.string().min(4, "Start date is required"),
  expectedCompletionDate: z.string().min(4, "Expected completion date is required"),
  projectManagerId: z.string().optional(),
  status: z.enum(["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
  services: z.array(projectServiceInputSchema).min(1, "Assign at least one service"),
  assignedWorkers: z
    .array(
      z.object({
        workerId: z.string().min(1),
        workerName: z.string().optional(),
        role: z.string().min(2),
      })
    )
    .optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().min(2),
        targetDate: z.string(),
        status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).optional(),
      })
    )
    .optional(),
  notes: z.string().optional(),
});

export type ProjectInput = z.infer<typeof projectSchema>;

export async function getProjects(options?: {
  search?: string;
  query?: string;
  division?: BusinessDivisionCode | "ALL" | "COMBINED";
  status?: ProjectEntity["status"] | "ALL";
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<ProjectEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("projects")
    .select("id, code, name, customer_id, business_division, description, start_date, expected_completion_date, actual_completion_date, status, agreed_value_paise, notes, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }
  if (options?.division && options.division !== "ALL" && options.division !== "COMBINED") {
    query = query.eq("business_division", options.division);
  }
  if (options?.customerId) {
    query = query.eq("customer_id", options.customerId);
  }
  if (options?.dateFrom) query = query.gte("start_date", options.dateFrom);
  if (options?.dateTo) query = query.lte("start_date", options.dateTo);

  const searchTerm = (options?.search || options?.query || "").trim();
  if (searchTerm) {
    const safeSearch = searchTerm.replace(/[%,]/g, " ");
    const [{ data: matchingCustomers }, { data: matchingWorkers }] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.%${safeSearch}%,code.ilike.%${safeSearch}%`).limit(5000),
      supabase.from("workers").select("id").ilike("full_name", `%${safeSearch}%`).limit(5000),
    ]);
    const customerIds = ((matchingCustomers || []) as { id: string }[]).map((row) => row.id);
    const workerIds = ((matchingWorkers || []) as { id: string }[]).map((row) => row.id);
    const [{ data: customerProjects }, { data: workerProjects }] = await Promise.all([
      customerIds.length ? supabase.from("projects").select("id").in("customer_id", customerIds) : Promise.resolve({ data: [] }),
      workerIds.length ? supabase.from("project_assignments").select("project_id").in("worker_id", workerIds) : Promise.resolve({ data: [] }),
    ]);
    const relationIds = [
      ...((customerProjects || []) as { id: string }[]).map((row) => row.id),
      ...((workerProjects || []) as { project_id: string }[]).map((row) => row.project_id),
    ];
    const clauses = [`name.ilike.%${safeSearch}%`, `code.ilike.%${safeSearch}%`];
    if (relationIds.length) clauses.push(`id.in.(${[...new Set(relationIds)].join(",")})`);
    query = query.or(clauses.join(","));
  }

  const { data: rows, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch projects: ${error.message}`);
  }

  const projectRows = (rows || []) as Record<string, unknown>[];
  const projectIds = projectRows.map((row) => String(row.id));
  const customerIds = [...new Set(projectRows.map((row) => String(row.customer_id)))];
  const [{ data: cusRows }, { data: psRows }, { data: paRows }, { data: pmRows }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name").in("id", customerIds) : Promise.resolve({ data: [] }),
    projectIds.length ? supabase.from("project_services").select("*").in("project_id", projectIds) : Promise.resolve({ data: [] }),
    projectIds.length ? supabase.from("project_assignments").select("*").in("project_id", projectIds) : Promise.resolve({ data: [] }),
    projectIds.length ? supabase.from("project_milestones").select("*").in("project_id", projectIds) : Promise.resolve({ data: [] }),
  ]);
  const serviceIds = [...new Set(((psRows || []) as Record<string, unknown>[]).map((row) => String(row.service_id)))];
  const workerIds = [...new Set(((paRows || []) as Record<string, unknown>[]).map((row) => String(row.worker_id)))];
  const [{ data: srvRows }, { data: wrkRows }] = await Promise.all([
    serviceIds.length ? supabase.from("services").select("id, name").in("id", serviceIds) : Promise.resolve({ data: [] }),
    workerIds.length ? supabase.from("workers").select("id, full_name").in("id", workerIds) : Promise.resolve({ data: [] }),
  ]);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const srvMap = new Map<string, string>(
    ((srvRows || []) as { id: string; name: string }[]).map((s) => [s.id, s.name])
  );
  const wrkMap = new Map<string, string>(
    ((wrkRows || []) as { id: string; full_name: string }[]).map((w) => [w.id, w.full_name])
  );

  const psMap = new Map<string, ProjectServiceAssignment[]>();
  for (const r of (psRows || []) as Record<string, unknown>[]) {
    const pid = String(r.project_id);
    const arr = psMap.get(pid) || [];
    arr.push({
      id: String(r.id),
      serviceId: String(r.service_id),
      serviceName: srvMap.get(String(r.service_id)) || "Service",
      agreedRatePaise: Number(r.agreed_rate_paise || 0),
      quantity: Number(r.quantity || 1),
      billingTimeline: String(r.billing_timeline) as BillingTimeline,
      subtotalPaise: Number(r.subtotal_paise || 0),
    });
    psMap.set(pid, arr);
  }

  const paMap = new Map<string, ProjectWorkerAssignment[]>();
  for (const r of (paRows || []) as Record<string, unknown>[]) {
    const pid = String(r.project_id);
    const arr = paMap.get(pid) || [];
    arr.push({
      workerId: String(r.worker_id),
      workerName: wrkMap.get(String(r.worker_id)) || "Worker",
      role: String(r.role),
      assignedAt: String(r.assigned_at),
    });
    paMap.set(pid, arr);
  }

  const pmMap = new Map<string, ProjectMilestoneItem[]>();
  for (const r of (pmRows || []) as Record<string, unknown>[]) {
    const pid = String(r.project_id);
    const arr = pmMap.get(pid) || [];
    arr.push({
      id: String(r.id),
      title: String(r.title),
      targetDate: String(r.target_date),
      status: String(r.status) as ProjectMilestoneItem["status"],
    });
    pmMap.set(pid, arr);
  }

  const list: ProjectEntity[] = projectRows.map((r) => {
    const id = String(r.id);
    return {
      id,
      code: String(r.code),
      name: String(r.name),
      customerId: String(r.customer_id),
      customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
      businessDivision: String(r.business_division) as BusinessDivisionCode,
      description: r.description ? String(r.description) : "",
      services: psMap.get(id) || [],
      assignedWorkers: paMap.get(id) || [],
      milestones: pmMap.get(id) || [],
      startDate: String(r.start_date),
      expectedCompletionDate: String(r.expected_completion_date),
      actualCompletionDate: r.actual_completion_date ? String(r.actual_completion_date) : undefined,
      status: String(r.status) as ProjectEntity["status"],
      agreedValuePaise: Number(r.agreed_value_paise || 0),
      notes: r.notes ? String(r.notes) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });

  return list;
}

export async function getProjectById(id: string): Promise<ProjectEntity | null> {
  const projects = await getProjects();
  return projects.find((p) => p.id === id) || null;
}

export async function createProject(
  input: ProjectInput
): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { supabase, session } = await requireAdminSession();

  const normalizedServices = parsed.data.services.map((s) => {
    const ratePaise = s.agreedRatePaise ?? Math.round((s.agreedRateRupees || 0) * 100);
    return {
      ...s,
      ratePaise,
    };
  });
  const agreedValuePaise = normalizedServices.reduce(
    (sum, s) => sum + s.ratePaise * s.quantity,
    0
  );

  const assignmentByWorker = new Map<string, { workerId: string; role: string }>();
  for (const worker of parsed.data.assignedWorkers || []) {
    const previous = assignmentByWorker.get(worker.workerId);
    assignmentByWorker.set(worker.workerId, {
      workerId: worker.workerId,
      role: parsed.data.projectManagerId === worker.workerId
        ? `${worker.role} / Project Manager`
        : previous?.role || worker.role,
    });
  }
  if (parsed.data.projectManagerId && !assignmentByWorker.has(parsed.data.projectManagerId)) {
    assignmentByWorker.set(parsed.data.projectManagerId, { workerId: parsed.data.projectManagerId, role: "Project Manager" });
  }
  const { data: projectId, error } = await supabase.rpc("create_project_atomic", {
    p_project: {
      name: parsed.data.name.trim(),
      customer_id: parsed.data.customerId,
      business_division: parsed.data.businessDivision,
      description: parsed.data.description?.trim() || "",
      start_date: parsed.data.startDate,
      expected_completion_date: parsed.data.expectedCompletionDate,
      project_manager_id: parsed.data.projectManagerId || null,
      status: parsed.data.status || "PLANNED",
      agreed_value_paise: agreedValuePaise,
      notes: parsed.data.notes?.trim() || null,
    },
    p_services: normalizedServices.map((s) => ({
      service_id: s.serviceId,
      agreed_rate_paise: s.ratePaise,
      quantity: s.quantity,
      billing_timeline: s.billingTimeline,
      subtotal_paise: s.ratePaise * s.quantity,
    })),
    p_assignments: [...assignmentByWorker.values()],
    p_milestones: parsed.data.milestones || [],
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.data.idempotencyKey || crypto.randomUUID(),
  } as never);
  if (error || !projectId) return { success: false, error: error?.message || "Could not create project." };

  await recordAudit({
    action: "CREATE_PROJECT",
    entityType: "PROJECT",
    entityId: String(projectId),
    metadata: { name: parsed.data.name, agreedValuePaise },
  });

  return { success: true };
}

export async function updateProjectStatus(
  id: string,
  newStatus: ProjectEntity["status"]
): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    status: newStatus,
    updated_at: new Date().toISOString(),
  };
  if (newStatus === "COMPLETED") {
    patch.actual_completion_date = new Date().toISOString().split("T")[0];
  }

  const { error } = await supabase.from("projects").update(patch as never).eq("id", id);
  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "UPDATE_PROJECT_STATUS",
    entityType: "PROJECT",
    entityId: id,
    metadata: { newStatus },
  });

  return { success: true, project: (await getProjectById(id)) || undefined };
}

export async function updateProject(
  id: string,
  input: Partial<ProjectInput>
): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.startDate !== undefined) patch.start_date = input.startDate;
  if (input.expectedCompletionDate !== undefined) {
    patch.expected_completion_date = input.expectedCompletionDate;
  }
  if (input.notes !== undefined) patch.notes = input.notes.trim() || null;

  const { error } = await supabase.from("projects").update(patch as never).eq("id", id);
  if (error) return { success: false, error: error.message };

  if (input.milestones) {
    await supabase.from("project_milestones").delete().eq("project_id", id);
    if (input.milestones.length > 0) {
      await supabase.from("project_milestones").insert(
        input.milestones.map((m) => ({
          project_id: id,
          title: m.title,
          target_date: m.targetDate,
          status: m.status || "PENDING",
        })) as never
      );
    }
  }

  if (input.assignedWorkers) {
    await supabase.from("project_assignments").delete().eq("project_id", id);
    const assignmentByWorker = new Map(input.assignedWorkers.map((worker) => [worker.workerId, worker]));
    if (assignmentByWorker.size > 0) {
      await supabase.from("project_assignments").insert(
        [...assignmentByWorker.values()].map((w) => ({
          project_id: id,
          worker_id: w.workerId,
          role: w.role,
        })) as never
      );
    }
  }

  await recordAudit({
    action: "UPDATE_PROJECT",
    entityType: "PROJECT",
    entityId: id,
    metadata: { updatedFields: Object.keys(input) },
  });

  return { success: true, project: (await getProjectById(id)) || undefined };
}

export async function reassignProjectManager(
  projectId: string,
  newWorkerId: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const { session, supabase } = await requireAdminSession();

  const { data: wrk } = await supabase
    .from("workers")
    .select("id, status")
    .eq("id", newWorkerId)
    .maybeSingle();

  if (!wrk || (wrk as { status: string }).status !== "ACTIVE") {
    return { success: false, error: "A project manager must be an active worker." };
  }

  const { data: prj } = await supabase
    .from("projects")
    .select("id, customer_id, project_manager_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!prj) return { success: false, error: "Project not found." };
  const prjRow = prj as { id: string; customer_id: string; project_manager_id: string | null };

  const { error: updErr } = await supabase
    .from("projects")
    .update({ project_manager_id: newWorkerId, updated_at: new Date().toISOString() } as never)
    .eq("id", projectId);

  if (updErr) return { success: false, error: updErr.message };

  await supabase.from("customer_responsibility_history").insert({
    customer_id: prjRow.customer_id,
    responsibility_type: "PROJECT_MANAGER",
    previous_worker_id: prjRow.project_manager_id,
    new_worker_id: newWorkerId,
    reason: reason?.trim() || null,
    actor_admin_id: session.profile.id,
  } as never);

  await recordAudit({
    action: "REASSIGN_PROJECT_MANAGER",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { previousWorkerId: prjRow.project_manager_id, newWorkerId, reason },
  });

  return { success: true };
}

export async function updateProjectMilestoneStatus(
  projectId: string,
  milestoneId: string,
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED"
): Promise<{ success: boolean; createdOccurrences?: number; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("project_milestones")
    .update({ status } as never)
    .eq("id", milestoneId)
    .eq("project_id", projectId);

  if (error) return { success: false, error: error.message };

  let createdOccurrences = 0;
  if (status === "COMPLETED") {
    const { data: occCount, error: occErr } = await supabase.rpc(
      "create_milestone_billing_occurrence",
      { p_milestone_id: milestoneId } as never
    );
    if (occErr) {
      return { success: false, error: `Milestone saved, but billing trigger failed: ${occErr.message}` };
    }
    createdOccurrences = Number(occCount || 0);
  }

  await recordAudit({
    action: "UPDATE_PROJECT_MILESTONE",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { milestoneId, status, createdOccurrences },
  });
  return { success: true, createdOccurrences };
}

export async function addProjectMilestone(
  projectId: string,
  input: { title: string; targetDate: string }
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  if (!input.title.trim() || !input.targetDate) {
    return { success: false, error: "Milestone title and target date are required." };
  }
  const { error } = await supabase.from("project_milestones").insert({
    project_id: projectId,
    title: input.title.trim(),
    target_date: input.targetDate,
    status: "PENDING",
  } as never);
  if (error) return { success: false, error: error.message };
  await recordAudit({
    action: "ADD_PROJECT_MILESTONE",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { title: input.title.trim(), targetDate: input.targetDate },
  });
  return { success: true };
}

export async function editProjectMilestone(
  projectId: string,
  milestoneId: string,
  input: { title: string; targetDate: string }
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  if (!input.title.trim() || !input.targetDate) {
    return { success: false, error: "Milestone title and target date are required." };
  }
  const { error } = await supabase
    .from("project_milestones")
    .update({ title: input.title.trim(), target_date: input.targetDate } as never)
    .eq("id", milestoneId)
    .eq("project_id", projectId);
  if (error) return { success: false, error: error.message };
  await recordAudit({
    action: "EDIT_PROJECT_MILESTONE",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { milestoneId, title: input.title.trim(), targetDate: input.targetDate },
  });
  return { success: true };
}

export async function addProjectWorkerAssignment(
  projectId: string,
  workerId: string,
  role: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  if (!workerId || !role.trim()) {
    return { success: false, error: "Active worker and responsibility role are required." };
  }
  const { data: wrk } = await supabase.from("workers").select("id, status").eq("id", workerId).maybeSingle();
  if (!wrk || (wrk as { status: string }).status !== "ACTIVE") {
    return { success: false, error: "Only active workers can be assigned to a project." };
  }
  const { data: existing } = await supabase
    .from("project_assignments")
    .select("id")
    .eq("project_id", projectId)
    .eq("worker_id", workerId)
    .maybeSingle();
  if (existing) {
    return { success: false, error: "This worker is already assigned to the project." };
  }
  const { error } = await supabase.from("project_assignments").insert({
    project_id: projectId,
    worker_id: workerId,
    role: role.trim(),
  } as never);
  if (error) return { success: false, error: error.message };
  await recordAudit({
    action: "ASSIGN_PROJECT_WORKER",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { workerId, role: role.trim() },
  });
  return { success: true };
}

export async function removeProjectWorkerAssignment(
  projectId: string,
  workerId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("project_assignments")
    .delete()
    .eq("project_id", projectId)
    .eq("worker_id", workerId);
  if (error) return { success: false, error: error.message };
  await recordAudit({
    action: "REMOVE_PROJECT_WORKER",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { workerId },
  });
  return { success: true };
}
