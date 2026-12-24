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
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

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

const projectExportSchema = z.object({
  query: z.string().max(200).optional(),
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  status: z.enum(["ALL", "PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000),
});
export type ProjectExportOptions = Omit<z.infer<typeof projectExportSchema>, "page">;
export interface ProjectExportRow { code: string; name: string; customerName: string; division: string; services: string; workers: string; status: string; startDate: string; targetDate: string; agreedValuePaise: number }

/** Authenticated page for exports. Relationship matches above the safe URL limit fail explicitly. */
export async function getProjectExportPage(input: ProjectExportOptions & { page: number }): Promise<{ rows: ProjectExportRow[]; totalPages: number }> {
  const options = projectExportSchema.parse(input);
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const { supabase } = await requireAdminSession();
  const raw = (options.query || "").trim();
  const term = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !term) return { rows: [], totalPages: 1 };
  let relatedIds: string[] = [];
  if (term) {
    const pattern = `%${term}%`;
    const matches = await Promise.all([
      supabase.from("customers").select("id", { count: "exact" }).or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("workers").select("id", { count: "exact" }).ilike("full_name", pattern).limit(201),
      supabase.from("services").select("id", { count: "exact" }).ilike("name", pattern).limit(201),
    ]);
    if (matches.some((item) => item.error)) throw new Error("Unable to search project relationships.");
    if (matches.some((item) => item.count == null || item.count > 200 || item.count !== (item.data?.length || 0))) throw new Error("Search matches too many related records; enter a more specific search.");
    const [customers, workers, services] = matches.map((item) => (item.data || []).map((row) => String(row.id)));
    const relations = await Promise.all([
      customers.length ? supabase.from("projects").select("id", { count: "exact" }).in("customer_id", customers).limit(201) : Promise.resolve({ data: [], error: null, count: 0 }),
      workers.length ? supabase.from("project_assignments").select("project_id", { count: "exact" }).in("worker_id", workers).limit(201) : Promise.resolve({ data: [], error: null, count: 0 }),
      services.length ? supabase.from("project_services").select("project_id", { count: "exact" }).in("service_id", services).limit(201) : Promise.resolve({ data: [], error: null, count: 0 }),
    ]);
    if (relations.some((item) => item.error)) throw new Error("Unable to search project relationships.");
    if (relations.some((item) => item.count == null || item.count > 200 || item.count !== (item.data?.length || 0))) throw new Error("Search matches too many related projects; enter a more specific search.");
    relatedIds = [...new Set(relations.flatMap((item, index) => (item.data || []).map((row) => String(index === 0 ? (row as { id: string }).id : (row as { project_id: string }).project_id))))];
    if (relatedIds.length > 200) throw new Error("Search matches too many related projects; enter a more specific search.");
  }
  let query = supabase.from("projects").select("id, code, name, customer_id, business_division, status, start_date, expected_completion_date, agreed_value_paise", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.eq("business_division", options.division);
  if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (options.dateFrom) query = query.gte("start_date", options.dateFrom);
  if (options.dateTo) query = query.lte("start_date", options.dateTo);
  if (term) query = query.or([`name.ilike.%${term}%`, `code.ilike.%${term}%`, ...(relatedIds.length ? [`id.in.(${relatedIds.join(",")})`] : [])].join(","));
  const limit = 100;
  const result = await query.range((options.page - 1) * limit, options.page * limit - 1);
  if (result.error) throw new Error(`Unable to export projects: ${result.error.message}`);
  const projects = result.data || [];
  if (result.count == null || projects.length < Math.max(0, Math.min(limit, result.count - (options.page - 1) * limit))) throw new Error("Project export could not read a complete page. Contact your administrator.");
  const ids = projects.map((row) => String(row.id));
  const customerIds = [...new Set(projects.map((row) => String(row.customer_id)))];
  const customers = customerIds.length ? await supabase.from("customers").select("id, company_name", { count: "exact" }).in("id", customerIds) : { data: [], error: null, count: 0 };
  if (customers.error || customers.count == null || customers.count !== (customers.data?.length || 0)) throw new Error("Unable to load complete project customers for export.");
  const customerMap = new Map((customers.data || []).map((row) => [String(row.id), String(row.company_name)]));
  const serviceRows: Array<{ project_id: string; service_id: string }> = [];
  const assignmentRows: Array<{ project_id: string; worker_id: string }> = [];
  for (let offset = 0; ids.length; offset += 200) {
    const response = await supabase.from("project_services").select("project_id, service_id", { count: "exact" }).in("project_id", ids).order("id").range(offset, offset + 199);
    if (response.error || response.count == null || (response.data?.length || 0) < Math.max(0, Math.min(200, response.count - offset))) throw new Error("Project export could not read complete service records.");
    serviceRows.push(...(response.data || []));
    if (offset + (response.data?.length || 0) >= response.count) break;
  }
  for (let offset = 0; ids.length; offset += 200) {
    const response = await supabase.from("project_assignments").select("project_id, worker_id", { count: "exact" }).in("project_id", ids).order("project_id").order("worker_id").range(offset, offset + 199);
    if (response.error || response.count == null || (response.data?.length || 0) < Math.max(0, Math.min(200, response.count - offset))) throw new Error("Project export could not read complete team records.");
    assignmentRows.push(...(response.data || []));
    if (offset + (response.data?.length || 0) >= response.count) break;
  }
  const names = async (table: "services" | "workers", ids: string[]) => {
    const result = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 100) {
      const response = table === "services" ? await supabase.from("services").select("id, name", { count: "exact" }).in("id", ids.slice(i, i + 100)) : await supabase.from("workers").select("id, full_name", { count: "exact" }).in("id", ids.slice(i, i + 100));
      if (response.error || response.count == null || response.count !== (response.data?.length || 0)) throw new Error(`Unable to load complete ${table} for export.`);
      for (const row of response.data || []) result.set(String(row.id), String("name" in row ? row.name : row.full_name));
    }
    return result;
  };
  const [serviceNames, workerNames] = await Promise.all([names("services", [...new Set(serviceRows.map((row) => row.service_id))]), names("workers", [...new Set(assignmentRows.map((row) => row.worker_id))])]);
  return { totalPages: Math.max(1, Math.ceil((result.count || 0) / limit)), rows: projects.map((row) => ({
    code: String(row.code), name: String(row.name), customerName: customerMap.get(String(row.customer_id)) || "Unavailable", division: String(row.business_division), status: String(row.status), startDate: String(row.start_date), targetDate: String(row.expected_completion_date), agreedValuePaise: Number(row.agreed_value_paise),
    services: serviceRows.filter((item) => item.project_id === row.id).map((item) => serviceNames.get(item.service_id) || "Unavailable").join("; "), workers: assignmentRows.filter((item) => item.project_id === row.id).map((item) => workerNames.get(item.worker_id) || "Unavailable").join("; "),
  })) };
}

export async function getProjectsForExport(input: ProjectExportOptions): Promise<ProjectExportRow[]> {
  const first = await getProjectExportPage({ ...input, page: 1 });
  const rows = [...first.rows];
  for (let page = 2; page <= first.totalPages; page += 1) rows.push(...(await getProjectExportPage({ ...input, page })).rows);
  return rows;
}

export async function getProjects(options?: {
  search?: string;
  query?: string;
  division?: BusinessDivisionCode | "ALL" | "COMBINED";
  status?: ProjectEntity["status"] | "ALL";
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  includeDetails?: boolean;
}): Promise<ProjectEntity[]> {
  const startedAt = performance.now();
  const { supabase } = await requireAdminSession();
  const includeDetails = options?.includeDetails !== false;

  let query = supabase.from("projects")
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
    const safeSearch = searchTerm.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
    if (!safeSearch) return [];
    const [customerResult, workerResult, serviceResult] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.%${safeSearch}%,code.ilike.%${safeSearch}%`).limit(5000),
      supabase.from("workers").select("id").ilike("full_name", `%${safeSearch}%`).limit(5000),
      supabase.from("services").select("id").ilike("name", `%${safeSearch}%`).limit(5000),
    ]);
    if (customerResult.error || workerResult.error || serviceResult.error) throw new Error("Failed to search project relationships.");
    const customerIds = ((customerResult.data || []) as { id: string }[]).map((row) => row.id);
    const workerIds = ((workerResult.data || []) as { id: string }[]).map((row) => row.id);
    const serviceIds = ((serviceResult.data || []) as { id: string }[]).map((row) => row.id);
    const [customerProjects, workerProjects, serviceProjects] = await Promise.all([
      customerIds.length ? supabase.from("projects").select("id").in("customer_id", customerIds) : Promise.resolve({ data: [] }),
      workerIds.length ? supabase.from("project_assignments").select("project_id").in("worker_id", workerIds) : Promise.resolve({ data: [] }),
      serviceIds.length ? supabase.from("project_services").select("project_id").in("service_id", serviceIds) : Promise.resolve({ data: [] }),
    ]);
    if ("error" in customerProjects && customerProjects.error || "error" in workerProjects && workerProjects.error || "error" in serviceProjects && serviceProjects.error) throw new Error("Failed to search project relationships.");
    const relationIds = [
      ...((customerProjects.data || []) as { id: string }[]).map((row) => row.id),
      ...((workerProjects.data || []) as { project_id: string }[]).map((row) => row.project_id),
      ...((serviceProjects.data || []) as { project_id: string }[]).map((row) => row.project_id),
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
    includeDetails && projectIds.length ? supabase.from("project_services").select("id, project_id, service_id, agreed_rate_paise, quantity, billing_timeline, subtotal_paise").in("project_id", projectIds) : Promise.resolve({ data: [] }),
    projectIds.length ? supabase.from("project_assignments").select("project_id, worker_id, role, assigned_at").in("project_id", projectIds) : Promise.resolve({ data: [] }),
    includeDetails && projectIds.length ? supabase.from("project_milestones").select("id, project_id, title, target_date, status").in("project_id", projectIds) : Promise.resolve({ data: [] }),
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

  if (process.env.PERF_DIAGNOSTICS === "1") console.info("[perf:projects]", JSON.stringify({ stage: "list", durationMs: Math.round(performance.now() - startedAt), projectCount: list.length, includeDetails, hasSearch: Boolean(searchTerm), customerLookupCount: customerIds.length, assignmentCount: ((paRows || []) as unknown[]).length }));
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

  const createdProject = await getProjectById(String(projectId));
  await recordAudit({
    action: "CREATE_PROJECT",
    entityType: "PROJECT",
    entityId: String(projectId),
    metadata: {
      projectId: String(projectId), projectCode: createdProject?.code || "", projectName: createdProject?.name || parsed.data.name,
      customerId: parsed.data.customerId, customerName: createdProject?.customerName || "",
      projectValuePaise: agreedValuePaise, businessDivision: parsed.data.businessDivision,
      projectManagerName: createdProject?.projectManagerName || "",
    },
  });

  return { success: true, project: createdProject || undefined };
}

export async function updateProjectStatus(
  id: string,
  newStatus: ProjectEntity["status"]
): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  const { error } = await supabase.rpc("update_project_status_atomic", {
    p_project_id: id,
    p_status: newStatus,
    p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  return { success: true, project: (await getProjectById(id)) || undefined };
}

export async function updateProject(
  id: string,
  input: Partial<ProjectInput>,
  expectedUpdatedAt: string
): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  if (!expectedUpdatedAt) return { success: false, error: "Reload the project before saving changes." };
  if (input.services !== undefined) {
    return { success: false, error: "Contracted service prices are historical snapshots and cannot be replaced by this project edit." };
  }

  // Replacing milestone rows destroys their IDs and may detach billing history.
  // The existing input does not carry milestone IDs, so only accept an
  // unchanged snapshot here. Use the dedicated milestone actions for edits.
  if (input.milestones !== undefined) {
    const { data, error, count } = await supabase.from("project_milestones")
      .select("title,target_date,status", { count: "exact" }).eq("project_id", id);
    if (error) return { success: false, error: "Could not verify existing milestones. No changes were saved." };
    const existing = (data || []) as Array<{ title: string; target_date: string; status: string }>;
    const key = (title: string, date: string, status: string) => JSON.stringify([title, date, status]);
    const before = existing.map((m) => key(m.title, m.target_date, m.status)).sort();
    const after = input.milestones.map((m) => key(m.title, m.targetDate, m.status || "PENDING")).sort();
    if (count !== existing.length || before.length !== after.length || before.some((value, index) => value !== after[index])) {
      return { success: false, error: "Update milestones using the project timeline controls; existing milestone records cannot be replaced." };
    }
  }

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined) patch.description = input.description.trim() || null;
  if (input.startDate !== undefined) patch.start_date = input.startDate;
  if (input.expectedCompletionDate !== undefined) patch.expected_completion_date = input.expectedCompletionDate;
  if (input.notes !== undefined) patch.notes = input.notes.trim() || null;
  const assignments = input.assignedWorkers === undefined ? null :
    [...new Map(input.assignedWorkers.map((worker) => [worker.workerId, worker])).values()]
      .map((worker) => ({ workerId: worker.workerId, role: worker.role }));
  const { error } = await supabase.rpc("update_project_atomic", {
    p_project_id: id,
    p_patch: patch,
    p_assignments: assignments,
    p_expected_updated_at: expectedUpdatedAt,
    p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  return { success: true, project: (await getProjectById(id)) || undefined };
}

export async function reassignProjectManager(
  projectId: string,
  newWorkerId: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  if ((reason || "").trim().length < 3) return { success: false, error: "A reason of at least 3 characters is required for a manager change." };
  const { error } = await supabase.rpc("reassign_project_manager_atomic", {
    p_project_id: projectId,
    p_new_worker_id: newWorkerId,
    p_reason: reason?.trim() || null,
    p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateProjectMilestoneStatus(
  projectId: string,
  milestoneId: string,
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED"
): Promise<{ success: boolean; createdOccurrences?: number; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  const { data, error } = await supabase.rpc("update_project_milestone_atomic", {
    p_project_id: projectId,
    p_milestone_id: milestoneId,
    p_status: status,
    p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  const createdOccurrences = Number(data || 0);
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
  const { session, supabase } = await requireAdminSession();
  if (!workerId || !role.trim()) {
    return { success: false, error: "Active worker and responsibility role are required." };
  }
  const { error } = await supabase.rpc("mutate_project_assignment_atomic", {
    p_project_id: projectId, p_worker_id: workerId, p_role: role.trim(),
    p_action: "ADD", p_reason: null, p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function removeProjectWorkerAssignment(
  projectId: string,
  workerId: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  if (reason.trim().length < 3) return { success: false, error: "A removal reason of at least 3 characters is required." };
  const { error } = await supabase.rpc("mutate_project_assignment_atomic", {
    p_project_id: projectId, p_worker_id: workerId, p_role: null, p_reason: reason.trim(),
    p_action: "REMOVE", p_actor_id: session.profile.id,
  } as never);
  if (error) return { success: false, error: error.message };
  return { success: true };
}
