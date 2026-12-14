"use server";

import { z } from "zod";
import type { ServiceEntity, ServiceTimelineOption } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { randomUUID } from "crypto";

type BusinessDivisionCode = "WEB_DEV" | "DIGITAL_MKT";
type BillingTimeline = "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";

const serviceSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  name: z.string().min(2, "Service name is required"),
  description: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  defaultPricePaise: z.number().int().min(0, "Price cannot be negative").optional(),
  defaultPriceRupees: z.number().min(0).optional(),
  defaultTimeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
  supportedTimelines: z
    .array(
      z.object({
        timeline: z.enum(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]),
        pricePaise: z.number().int().min(0),
      })
    )
    .optional(),
});

export type ServiceInput = z.infer<typeof serviceSchema>;

function mapServiceRow(
  row: Record<string, unknown>,
  timelines: ServiceTimelineOption[]
): ServiceEntity {
  const defaultTl = String(row.default_timeline) as BillingTimeline;
  const defaultPrice = Number(row.default_price_paise || 0);
  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    description: row.description ? String(row.description) : "",
    businessDivision: String(row.business_division) as BusinessDivisionCode,
    defaultPricePaise: defaultPrice,
    defaultTimeline: defaultTl,
    alternativeTimelines:
      timelines.length > 0 ? timelines : [{ timeline: defaultTl, pricePaise: defaultPrice }],
    status: (row.status || "ACTIVE") as ServiceEntity["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function getServices(options?: {
  search?: string;
  query?: string;
  division?: BusinessDivisionCode | "ALL" | "COMBINED";
  status?: "ACTIVE" | "ARCHIVED" | "ALL";
}): Promise<ServiceEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("services")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (options?.status && options.status !== "ALL") {
    query = query.eq("status", options.status);
  }
  if (options?.division && options.division !== "ALL" && options.division !== "COMBINED") {
    query = query.eq("business_division", options.division);
  }

  // Apply search before fetching rows so matches are not limited to the first
  // page returned by PostgREST. Remove filter-language metacharacters.
  const rawSearch = (options?.search || options?.query || "").trim();
  const safeSearch = rawSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (rawSearch && !safeSearch) return [];
  if (safeSearch) {
    const pattern = `%${safeSearch}%`;
    query = query.or(`name.ilike.${pattern},code.ilike.${pattern},description.ilike.${pattern}`);
  }

  const rows: Record<string, unknown>[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed to fetch services: ${error.message}`);
    const page = (data || []) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }

  const serviceIds = ((rows || []) as { id: string }[]).map((row) => row.id);
  const idChunks = Array.from({ length: Math.ceil(serviceIds.length / pageSize) }, (_, index) => serviceIds.slice(index * pageSize, (index + 1) * pageSize));
  const timelineResults = await Promise.all(idChunks.map((ids) => supabase.from("service_billing_timelines").select("service_id, timeline, price_paise").in("service_id", ids)));
  const timelinesError = timelineResults.find((result) => result.error)?.error;
  if (timelinesError) throw new Error(`Failed to fetch service billing timelines: ${timelinesError.message}`);
  const tlRows = timelineResults.flatMap((result) => result.data || []);

  const tlMap = new Map<string, ServiceTimelineOption[]>();
  for (const t of (tlRows || []) as {
    service_id: string;
    timeline: BillingTimeline;
    price_paise: number;
  }[]) {
    const arr = tlMap.get(t.service_id) || [];
    arr.push({ timeline: t.timeline, pricePaise: Number(t.price_paise) });
    tlMap.set(t.service_id, arr);
  }

  const list = ((rows || []) as Record<string, unknown>[]).map((r) =>
    mapServiceRow(r, tlMap.get(String(r.id)) || [])
  );

  return list;
}

export async function getServiceById(id: string): Promise<ServiceEntity | null> {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch service: ${error.message}`);
  }
  if (!data) return null;

  const { data: tlRows } = await supabase
    .from("service_billing_timelines")
    .select("timeline, price_paise")
    .eq("service_id", id);

  const timelines = ((tlRows || []) as { timeline: BillingTimeline; price_paise: number }[]).map(
    (t) => ({ timeline: t.timeline, pricePaise: Number(t.price_paise) })
  );

  return mapServiceRow(data as Record<string, unknown>, timelines);
}

export async function createService(
  input: ServiceInput
): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { supabase, session } = await requireAdminSession();
  const pricePaise =
    parsed.data.defaultPricePaise ??
    Math.round((parsed.data.defaultPriceRupees || 0) * 100);

  const timelines = parsed.data.supportedTimelines || [
    {
      timeline: parsed.data.defaultTimeline,
      pricePaise,
    },
  ];

  const { data: serviceId, error } = await supabase.rpc("create_service_atomic", {
    p_service: {
      name: parsed.data.name.trim(),
      description: parsed.data.description?.trim() || "",
      business_division: parsed.data.businessDivision,
      default_price_paise: pricePaise,
      default_timeline: parsed.data.defaultTimeline,
      status: "ACTIVE",
    },
    p_timelines: timelines.map((t) => ({ timeline: t.timeline, price_paise: t.pricePaise })),
    p_actor_id: session.profile.id,
    p_idempotency_key: parsed.data.idempotencyKey || randomUUID(),
  } as never);
  if (error || !serviceId) return { success: false, error: error?.message || "Failed to create service." };
  const result = serviceId as { service_id?: string; replayed?: boolean };
  if (!result.service_id) return { success: false, error: "Service was saved but could not be confirmed." };

  if (!result.replayed) await recordAudit({
    action: "CREATE_SERVICE",
    entityType: "SERVICE",
    entityId: result.service_id,
    metadata: { name: parsed.data.name },
  });

  return { success: true };
}

export async function updateService(
  id: string,
  input: Partial<ServiceInput>
): Promise<{ success: boolean; service?: ServiceEntity; error?: string }> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.businessDivision !== undefined) patch.business_division = input.businessDivision;
  if (input.defaultPricePaise !== undefined) patch.default_price_paise = input.defaultPricePaise;
  if (input.defaultPriceRupees !== undefined) patch.default_price_paise = Math.round(input.defaultPriceRupees * 100);
  if (input.defaultTimeline !== undefined) patch.default_timeline = input.defaultTimeline;
  if (input.status !== undefined) patch.status = input.status;
  const { error } = await supabase.rpc("update_service_atomic", {
    p_service_id: id,
    p_patch: patch,
    p_timelines: input.supportedTimelines?.map((t) => ({ timeline: t.timeline, price_paise: t.pricePaise })) ?? null,
  } as never);
  if (error) return { success: false, error: error.message };

  await recordAudit({
    action: "UPDATE_SERVICE",
    entityType: "SERVICE",
    entityId: id,
    metadata: { updatedFields: Object.keys(input) },
  });

  return { success: true };
}

export async function archiveService(id: string, reason: string): Promise<{ success: boolean; error?: string }> {
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 8 || normalizedReason.length > 500) return { success: false, error: "Enter an archive reason between 8 and 500 characters." };
  const { supabase } = await requireAdminSession();
  const { data: previous } = await supabase.from("services").select("code, name, status").eq("id", id).maybeSingle();
  if (!previous) return { success: false, error: "Service was not found." };
  if (previous.status === "ARCHIVED") return { success: true };
  const { error } = await supabase
    .from("services")
    .update({ status: "ARCHIVED", updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  await recordAudit({ action: "ARCHIVE_SERVICE", entityType: "SERVICE", entityId: id, metadata: { reason: normalizedReason, reference: previous.code, name: previous.name, previousStatus: previous.status, resultingStatus: "ARCHIVED" } });
  return { success: true };
}

export async function restoreService(id: string): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("services")
    .update({ status: "ACTIVE", updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  await recordAudit({ action: "RESTORE_SERVICE", entityType: "SERVICE", entityId: id });
  return { success: true };
}
