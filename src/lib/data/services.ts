import { z } from "zod";
import { ServiceEntity, ServiceTimelineOption } from "@/types/admin";
import { INITIAL_SERVICES } from "./master-data-fixtures";
import { recordAudit } from "./audit";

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

const servicesStore: ServiceEntity[] = [...INITIAL_SERVICES];
let serviceSeq = 6;

function generateNextServiceCode(): string {
  const code = `SRV-${serviceSeq.toString().padStart(4, "0")}`;
  serviceSeq++;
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

  return servicesStore.filter((s) => {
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
  const s = servicesStore.find((item) => item.id === id || item.code === id);
  return s || null;
}

export async function createService(input: ServiceInput): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // Duplicate name check
  const existing = servicesStore.find((s) => s.name.toLowerCase() === input.name.toLowerCase().trim());
  if (existing) {
    return { success: false, error: `Service "${input.name}" already exists (${existing.code}).` };
  }

  const altTimelines: ServiceTimelineOption[] = (input.alternativeTimelines || []).map((alt) => ({
    timeline: alt.timeline,
    pricePaise: Math.round(alt.priceRupees * 100),
  }));

  const newService: ServiceEntity = {
    id: `srv-${Date.now().toString(36)}`,
    code: generateNextServiceCode(),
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

  servicesStore.unshift(newService);

  await recordAudit({
    action: "SERVICE_CREATED",
    entityType: "SERVICE",
    entityId: newService.id,
    metadata: { code: newService.code, name: newService.name, division: newService.businessDivision },
  });

  return { success: true, service: newService };
}

export async function updateService(id: string, input: Partial<ServiceInput>): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const idx = servicesStore.findIndex((s) => s.id === id);
  if (idx === -1) {
    return { success: false, error: "Service not found." };
  }

  const existing = servicesStore[idx];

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

  servicesStore[idx] = updated;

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
