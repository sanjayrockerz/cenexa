import { z } from "zod";
import { ProjectEntity, ProjectServiceAssignment, ProjectWorkerAssignment, ProjectMilestoneItem } from "@/types/admin";
import { recordAudit } from "./audit";
import { getCustomerById } from "./customers";
import { getDb, saveDb } from "./db";

export const projectServiceInputSchema = z.object({
  serviceId: z.string().min(1, "Service ID is required."),
  serviceName: z.string().min(1),
  agreedRateRupees: z.number().min(0, "Rate must be non-negative."),
  quantity: z.number().int().min(1, "Quantity must be at least 1."),
  billingTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
});

export const projectSchema = z.object({
  name: z.string().min(3, "Project name must be at least 3 characters."),
  customerId: z.string().min(1, "Linked customer is required."),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  description: z.string().min(5, "Project description is required."),
  services: z.array(projectServiceInputSchema).min(1, "Assign at least one service to the project."),
  assignedWorkers: z.array(z.object({
    workerId: z.string(),
    workerName: z.string(),
    role: z.string().default("CONTRIBUTOR"),
  })).optional(),
  startDate: z.string().min(10, "Valid start date is required (YYYY-MM-DD)."),
  expectedCompletionDate: z.string().min(10, "Expected completion date is required."),
  status: z.enum(["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).default("PLANNED"),
  milestones: z.array(z.object({
    title: z.string().min(2),
    targetDate: z.string().min(10),
    status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]).default("PENDING"),
  })).optional(),
  notes: z.string().optional(),
});

export type ProjectInput = z.infer<typeof projectSchema>;

function generateNextProjectCode(): string {
  const db = getDb();
  const code = `PRJ-${db.meta.projectSeq.toString().padStart(4, "0")}`;
  db.meta.projectSeq++;
  saveDb(db);
  return code;
}

export async function getProjects(options?: {
  query?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: "ALL" | "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  customerId?: string;
  workerId?: string;
}): Promise<ProjectEntity[]> {
  const query = options?.query?.toLowerCase().trim() || "";
  const division = options?.division || "COMBINED";
  const statusFilter = options?.status || "ALL";
  const customerId = options?.customerId;
  const workerId = options?.workerId;

  const db = getDb();
  return db.projects.filter((p) => {
    const matchesQuery =
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.code.toLowerCase().includes(query) ||
      p.customerName.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query);

    const matchesDivision =
      division === "COMBINED" || p.businessDivision === division;

    const matchesStatus =
      statusFilter === "ALL" ? true : p.status === statusFilter;

    const matchesCustomer =
      !customerId || p.customerId === customerId;

    const matchesWorker =
      !workerId || p.assignedWorkers.some((w) => w.workerId === workerId);

    return matchesQuery && matchesDivision && matchesStatus && matchesCustomer && matchesWorker;
  });
}

export async function getProjectById(id: string): Promise<ProjectEntity | null> {
  const db = getDb();
  const p = db.projects.find((item) => item.id === id || item.code === id);
  return p || null;
}

export async function createProject(input: ProjectInput): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const customer = await getCustomerById(input.customerId);
  if (!customer) {
    return { success: false, error: "Referenced customer does not exist." };
  }

  // Calculate agreed value strictly from service items (snapshot rate * quantity)
  const mappedServices: ProjectServiceAssignment[] = input.services.map((s, idx) => {
    const agreedRatePaise = Math.round(s.agreedRateRupees * 100);
    const subtotalPaise = agreedRatePaise * s.quantity;
    return {
      id: `psrv-${Date.now()}-${idx}`,
      serviceId: s.serviceId,
      serviceName: s.serviceName,
      agreedRatePaise,
      quantity: s.quantity,
      billingTimeline: s.billingTimeline,
      subtotalPaise,
    };
  });

  const totalAgreedValuePaise = mappedServices.reduce((sum, s) => sum + s.subtotalPaise, 0);

  const mappedWorkers: ProjectWorkerAssignment[] = (input.assignedWorkers || []).map((w) => ({
    workerId: w.workerId,
    workerName: w.workerName,
    role: w.role || "CONTRIBUTOR",
    assignedAt: new Date().toISOString(),
  }));

  const mappedMilestones: ProjectMilestoneItem[] = (input.milestones || []).map((m, idx) => ({
    id: `mls-${Date.now()}-${idx}`,
    title: m.title,
    targetDate: m.targetDate,
    status: m.status,
  }));

  const code = generateNextProjectCode();
  const newProject: ProjectEntity = {
    id: `prj-${Date.now().toString(36)}`,
    code,
    name: input.name.trim(),
    customerId: customer.id,
    customerName: customer.companyName,
    businessDivision: input.businessDivision,
    description: input.description.trim(),
    services: mappedServices,
    assignedWorkers: mappedWorkers,
    startDate: input.startDate,
    expectedCompletionDate: input.expectedCompletionDate,
    status: input.status,
    agreedValuePaise: totalAgreedValuePaise,
    milestones: mappedMilestones,
    notes: input.notes?.trim() || undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const freshDb = getDb();
  freshDb.projects.unshift(newProject);
  saveDb(freshDb);

  await recordAudit({
    action: "PROJECT_CREATED",
    entityType: "PROJECT",
    entityId: newProject.id,
    metadata: {
      code: newProject.code,
      name: newProject.name,
      customer: newProject.customerName,
      agreedValuePaise: newProject.agreedValuePaise,
    },
  });

  return { success: true, project: newProject };
}

export async function updateProjectStatus(id: string, newStatus: ProjectEntity["status"]): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const db = getDb();
  const idx = db.projects.findIndex((p) => p.id === id || p.code === id);
  if (idx === -1) {
    return { success: false, error: "Project not found." };
  }

  const existing = db.projects[idx];
  const updated: ProjectEntity = {
    ...existing,
    status: newStatus,
    actualCompletionDate: newStatus === "COMPLETED" ? new Date().toISOString().split("T")[0] : existing.actualCompletionDate,
    updatedAt: new Date().toISOString(),
  };

  db.projects[idx] = updated;
  saveDb(db);

  await recordAudit({
    action: "PROJECT_STATUS_UPDATED",
    entityType: "PROJECT",
    entityId: id,
    metadata: { code: updated.code, oldStatus: existing.status, newStatus },
  });

  return { success: true, project: updated };
}

export async function updateProject(id: string, input: Partial<ProjectInput>): Promise<{ success: boolean; project?: ProjectEntity; error?: string }> {
  const db = getDb();
  const idx = db.projects.findIndex((p) => p.id === id || p.code === id);
  if (idx === -1) {
    return { success: false, error: "Project not found." };
  }

  const existing = db.projects[idx];
  let totalAgreedValue = existing.agreedValuePaise;
  let services = existing.services;

  if (input.services) {
    services = input.services.map((s, i) => {
      const agreedRatePaise = Math.round(s.agreedRateRupees * 100);
      return {
        id: `psrv-${Date.now()}-${i}`,
        serviceId: s.serviceId,
        serviceName: s.serviceName,
        agreedRatePaise,
        quantity: s.quantity,
        billingTimeline: s.billingTimeline,
        subtotalPaise: agreedRatePaise * s.quantity,
      };
    });
    totalAgreedValue = services.reduce((sum, s) => sum + s.subtotalPaise, 0);
  }

  const updated: ProjectEntity = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    businessDivision: input.businessDivision || existing.businessDivision,
    description: input.description !== undefined ? input.description.trim() : existing.description,
    services,
    agreedValuePaise: totalAgreedValue,
    startDate: input.startDate || existing.startDate,
    expectedCompletionDate: input.expectedCompletionDate || existing.expectedCompletionDate,
    status: input.status || existing.status,
    notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
    updatedAt: new Date().toISOString(),
  };

  db.projects[idx] = updated;
  saveDb(db);

  await recordAudit({
    action: "PROJECT_UPDATED",
    entityType: "PROJECT",
    entityId: id,
    metadata: { code: updated.code, changes: Object.keys(input) },
  });

  return { success: true, project: updated };
}
