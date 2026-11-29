import { z } from "zod";
import { WorkerEntity, WorkerCompensation } from "@/types/admin";
import { recordAudit } from "./audit";
import { isMfaStepUpActive } from "@/lib/auth/mfa";
import { getDb, saveDb } from "./db";

export const workerCompensationSchema = z.object({
  monthlySalaryRupees: z.number().min(0).default(0),
  projectRateRupees: z.number().min(0).default(0),
  incentivePercentage: z.number().min(0).max(100).default(0),
  payoutMethod: z.enum(["BANK_TRANSFER", "UPI", "CHEQUE"]).optional(),
  payoutDetails: z.record(z.string(), z.string()).optional(),
});

export const workerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters."),
  phone: z.string().min(8, "Valid phone number is required."),
  email: z.string().email("Valid email address is required."),
  address: z.string().optional(),
  joiningDate: z.string().min(10, "Valid joining date is required (YYYY-MM-DD)."),
  designation: z.string().min(2, "Designation is required."),
  businessDivisions: z.array(z.enum(["WEB_DEV", "DIGITAL_MKT"])).min(1, "Select at least one business division."),
  engagementType: z.enum(["FULL_TIME", "CONTRACT", "PART_TIME", "INTERN"]).default("FULL_TIME"),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).default("ACTIVE"),
  notes: z.string().optional(),
  compensation: workerCompensationSchema.optional(),
});

export type WorkerInput = z.infer<typeof workerSchema>;

function generateNextWorkerCode(): string {
  const db = getDb();
  const code = `WRK-${db.meta.workerSeq.toString().padStart(4, "0")}`;
  db.meta.workerSeq++;
  saveDb(db);
  return code;
}

export async function getWorkers(options?: {
  query?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: "ALL" | "ACTIVE" | "INACTIVE" | "ARCHIVED";
  includeCompensation?: boolean;
}): Promise<WorkerEntity[]> {
  const query = options?.query?.toLowerCase().trim() || "";
  const division = options?.division || "COMBINED";
  const statusFilter = options?.status || "ALL";

  // Check confidential step-up authorization before revealing sensitive salary/payout details
  const stepUpActive = await isMfaStepUpActive();
  const allowCompensation = Boolean(options?.includeCompensation && stepUpActive);

  const db = getDb();
  return db.workers
    .filter((w) => {
      const matchesQuery =
        !query ||
        w.fullName.toLowerCase().includes(query) ||
        w.code.toLowerCase().includes(query) ||
        w.email.toLowerCase().includes(query) ||
        w.designation.toLowerCase().includes(query);

      const matchesDivision =
        division === "COMBINED" || w.businessDivisions.includes(division);

      const matchesStatus =
        statusFilter === "ALL" ? w.status !== "ARCHIVED" : w.status === statusFilter;

      return matchesQuery && matchesDivision && matchesStatus;
    })
    .map((w) => {
      if (allowCompensation) {
        return w;
      }
      // Scrub confidential compensation data from ordinary directory view
      const publicWorker = { ...w };
      delete publicWorker.compensation;
      return publicWorker;
    });
}

export async function getWorkerById(id: string, includeCompensation = false): Promise<WorkerEntity | null> {
  const db = getDb();
  const w = db.workers.find((item) => item.id === id || item.code === id);
  if (!w) return null;

  const stepUpActive = await isMfaStepUpActive();
  if (includeCompensation && stepUpActive) {
    return w;
  }

  const publicWorker = { ...w };
  delete publicWorker.compensation;
  return publicWorker;
}

export async function createWorker(input: WorkerInput): Promise<{ success: boolean; worker?: WorkerEntity; error?: string }> {
  const parsed = workerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const db = getDb();
  // Duplicate email check
  const existing = db.workers.find((w) => w.email.toLowerCase() === input.email.toLowerCase().trim());
  if (existing) {
    return { success: false, error: `Worker with email "${input.email}" already exists (${existing.code}).` };
  }

  let compensation: WorkerCompensation | undefined = undefined;
  if (input.compensation) {
    compensation = {
      workerId: "",
      monthlySalaryPaise: Math.round(input.compensation.monthlySalaryRupees * 100),
      projectRatePaise: Math.round(input.compensation.projectRateRupees * 100),
      incentivePercentage: input.compensation.incentivePercentage,
      payoutMethod: input.compensation.payoutMethod,
      payoutDetails: input.compensation.payoutDetails,
    };
  }

  const newId = `wrk-${Date.now().toString(36)}`;
  if (compensation) {
    compensation.workerId = newId;
  }

  const code = generateNextWorkerCode();
  const newWorker: WorkerEntity = {
    id: newId,
    code,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    email: input.email.toLowerCase().trim(),
    address: input.address?.trim() || undefined,
    joiningDate: input.joiningDate,
    designation: input.designation.trim(),
    businessDivisions: input.businessDivisions,
    engagementType: input.engagementType,
    status: input.status,
    notes: input.notes?.trim() || undefined,
    compensation,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const freshDb = getDb();
  freshDb.workers.unshift(newWorker);
  saveDb(freshDb);

  await recordAudit({
    action: "WORKER_CREATED",
    entityType: "WORKER",
    entityId: newWorker.id,
    metadata: { code: newWorker.code, name: newWorker.fullName, role: newWorker.designation },
  });

  return { success: true, worker: newWorker };
}

export async function updateWorker(id: string, input: Partial<WorkerInput>): Promise<{ success: boolean; worker?: WorkerEntity; error?: string }> {
  const db = getDb();
  const idx = db.workers.findIndex((w) => w.id === id || w.code === id);
  if (idx === -1) {
    return { success: false, error: "Worker not found." };
  }

  const existing = db.workers[idx];

  let compensation = existing.compensation;
  if (input.compensation) {
    compensation = {
      workerId: id,
      monthlySalaryPaise: Math.round(input.compensation.monthlySalaryRupees * 100),
      projectRatePaise: Math.round(input.compensation.projectRateRupees * 100),
      incentivePercentage: input.compensation.incentivePercentage,
      payoutMethod: input.compensation.payoutMethod,
      payoutDetails: input.compensation.payoutDetails,
    };
  }

  const updated: WorkerEntity = {
    ...existing,
    fullName: input.fullName !== undefined ? input.fullName.trim() : existing.fullName,
    phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
    address: input.address !== undefined ? input.address.trim() : existing.address,
    designation: input.designation !== undefined ? input.designation.trim() : existing.designation,
    businessDivisions: input.businessDivisions || existing.businessDivisions,
    engagementType: input.engagementType || existing.engagementType,
    status: input.status || existing.status,
    notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
    compensation,
    updatedAt: new Date().toISOString(),
  };

  db.workers[idx] = updated;
  saveDb(db);

  await recordAudit({
    action: "WORKER_UPDATED",
    entityType: "WORKER",
    entityId: id,
    metadata: { code: updated.code, changes: Object.keys(input) },
  });

  return { success: true, worker: updated };
}

export async function setWorkerStatus(id: string, status: "ACTIVE" | "INACTIVE" | "ARCHIVED"): Promise<{ success: boolean; error?: string }> {
  return updateWorker(id, { status });
}
