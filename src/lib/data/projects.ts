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
}): Promise<ProjectEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("projects")
    .select("*")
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

  const [{ data: rows, error }, { data: cusRows }, { data: srvRows }, { data: wrkRows }, { data: psRows }, { data: paRows }, { data: pmRows }] =
    await Promise.all([
      query,
      supabase.from("customers").select("id, company_name"),
      supabase.from("services").select("id, name"),
      supabase.from("workers").select("id, full_name"),
      supabase.from("project_services").select("*"),
      supabase.from("project_assignments").select("*"),
      supabase.from("project_milestones").select("*"),
    ]);

  if (error) {
    throw new Error(`Failed to fetch projects: ${error.message}`);
  }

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

  let list: ProjectEntity[] = ((rows || []) as Record<string, unknown>[]).map((r) => {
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

  const searchTerm = options?.search || options?.query;
  if (searchTerm) {
    const q = searchTerm.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q)
    );
  }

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

  const { supabase } = await requireAdminSession();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", parsed.data.customerId)
    .maybeSingle();
  if (!customer) {
    return { success: false, error: "Selected customer does not exist." };
  }

  const workerIds = [
    ...(parsed.data.assignedWorkers || []).map((worker) => worker.workerId),
    ...(parsed.data.projectManagerId ? [parsed.data.projectManagerId] : []),
  ];
  if (workerIds.length > 0) {
    const { data: workers } = await supabase.from("workers").select("id, status").in("id", workerIds);
    const activeIds = new Set(((workers || []) as { id: string; status: string }[]).filter((worker) => worker.status === "ACTIVE").map((worker) => worker.id));
    if (activeIds.size !== new Set(workerIds).size) {
      return { success: false, error: "Only active workers can be assigned to a new project." };
    }
  }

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

  const { data, error } = await supabase
    .from("projects")
    .insert({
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
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to create project." };
  }

  const projectId = String((data as { id: string }).id);

  await supabase.from("project_services").insert(
    normalizedServices.map((s) => ({
      project_id: projectId,
      service_id: s.serviceId,
      agreed_rate_paise: s.ratePaise,
      quantity: s.quantity,
      billing_timeline: s.billingTimeline,
      subtotal_paise: s.ratePaise * s.quantity,
    })) as never
  );

  if (parsed.data.assignedWorkers && parsed.data.assignedWorkers.length > 0) {
    await supabase.from("project_assignments").insert(
      parsed.data.assignedWorkers.map((w) => ({
        project_id: projectId,
        worker_id: w.workerId,
        role: w.role,
      })) as never
    );
  }

  if (parsed.data.milestones && parsed.data.milestones.length > 0) {
    await supabase.from("project_milestones").insert(
      parsed.data.milestones.map((m) => ({
        project_id: projectId,
        title: m.title,
        target_date: m.targetDate,
        status: m.status || "PENDING",
      })) as never
    );
  }

  await recordAudit({
    action: "CREATE_PROJECT",
    entityType: "PROJECT",
    entityId: projectId,
    metadata: { code: String((data as { code: string }).code), name: parsed.data.name, agreedValuePaise },
  });

  return { success: true, project: (await getProjectById(projectId)) || undefined };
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
    if (input.assignedWorkers.length > 0) {
      await supabase.from("project_assignments").insert(
        input.assignedWorkers.map((w) => ({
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
