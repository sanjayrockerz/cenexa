import { z } from "zod";
import { ServiceEntity, ServiceTimelineOption } from "@/types/admin";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

export const serviceSchema = z.object({
  name: z.string().min(2, "Service name must be at least 2 characters."),
  description: z.string().min(5, "Service description is required."),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  defaultPriceRupees: z.number().min(1, "Default price in INR must be positive."),
  defaultTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
  alternativeTimelines: z.array(z.object({
    timeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
    priceRupees: z.number().min(1),
  })).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
});

export type ServiceInput = z.infer<typeof serviceSchema>;

function generateNextServiceCode(): string {
  const db = getDb();
  const code = `SRV-${db.meta.serviceSeq.toString().padStart(4, "0")}`;
  db.meta.serviceSeq++;
  saveDb(db);
  return code;
}

export async function getServices(options?: {
  query?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: "ALL" | "ACTIVE" | "ARCHIVED";
}): Promise<ServiceEntity[]> {
  const query = options?.query?.toLowerCase().trim() || "";
  const division = options?.division || "COMBINED";
  const statusFilter = options?.status || "ACTIVE";

  const db = getDb();
  return db.services.filter((s) => {
    const matchesQuery =
      !query ||
      s.name.toLowerCase().includes(query) ||
      s.code.toLowerCase().includes(query) ||
      s.description.toLowerCase().includes(query);

    const matchesDivision =
      division === "COMBINED" || s.businessDivision === division;

    const matchesStatus =
      statusFilter === "ALL" ? true : s.status === statusFilter;

    return matchesQuery && matchesDivision && matchesStatus;
  });
}

export async function getServiceById(id: string): Promise<ServiceEntity | null> {
  const db = getDb();
  const s = db.services.find((item) => item.id === id || item.code === id);
  return s || null;
}

export async function createService(input: ServiceInput): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const db = getDb();
  // Duplicate name check
  const existing = db.services.find((s) => s.name.toLowerCase() === input.name.toLowerCase().trim());
  if (existing) {
    return { success: false, error: `Service "${input.name}" already exists (${existing.code}).` };
  }

  const altTimelines: ServiceTimelineOption[] = (input.alternativeTimelines || []).map((alt) => ({
    timeline: alt.timeline,
    pricePaise: Math.round(alt.priceRupees * 100),
  }));

  const code = generateNextServiceCode();
  const newService: ServiceEntity = {
    id: `srv-${Date.now().toString(36)}`,
    code,
    name: input.name.trim(),
    description: input.description.trim(),
    businessDivision: input.businessDivision,
    defaultPricePaise: Math.round(input.defaultPriceRupees * 100), // Integer paise!
    defaultTimeline: input.defaultTimeline,
    alternativeTimelines: altTimelines,
    status: input.status,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const freshDb = getDb();
  freshDb.services.unshift(newService);
  saveDb(freshDb);

  await recordAudit({
    action: "SERVICE_CREATED",
    entityType: "SERVICE",
    entityId: newService.id,
    metadata: { code: newService.code, name: newService.name, division: newService.businessDivision },
  });

  return { success: true, service: newService };
}

export async function updateService(id: string, input: Partial<ServiceInput>): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const db = getDb();
  const idx = db.services.findIndex((s) => s.id === id || s.code === id);
  if (idx === -1) {
    return { success: false, error: "Service not found." };
  }

  const existing = db.services[idx];

  const updated: ServiceEntity = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    description: input.description !== undefined ? input.description.trim() : existing.description,
    businessDivision: input.businessDivision || existing.businessDivision,
    defaultPricePaise: input.defaultPriceRupees !== undefined ? Math.round(input.defaultPriceRupees * 100) : existing.defaultPricePaise,
    defaultTimeline: input.defaultTimeline || existing.defaultTimeline,
    alternativeTimelines: input.alternativeTimelines ? input.alternativeTimelines.map(a => ({ timeline: a.timeline, pricePaise: Math.round(a.priceRupees * 100) })) : existing.alternativeTimelines,
    status: input.status || existing.status,
    updatedAt: new Date().toISOString(),
  };

  db.services[idx] = updated;
  saveDb(db);

  await recordAudit({
    action: "SERVICE_UPDATED",
    entityType: "SERVICE",
    entityId: id,
    metadata: { code: updated.code, changes: Object.keys(input) },
  });

  return { success: true, service: updated };
}

export async function archiveService(id: string): Promise<{ success: boolean; error?: string }> {
  return updateService(id, { status: "ARCHIVED" });
}

export async function restoreService(id: string): Promise<{ success: boolean; error?: string }> {
  return updateService(id, { status: "ACTIVE" });
}
