"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminSession } from "@/lib/auth/actions";
import { z } from "zod";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

const auditListSchema = z.object({
  query: z.string().max(200).optional(),
  entityType: z.string().regex(/^[A-Z_]{1,64}$/).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type AuditListOptions = z.infer<typeof auditListSchema>;
export interface AuditListRow { id: string; actorEmail: string; action: string; entityType: string; entityId: string | null; metadata: Record<string, unknown>; createdAt: string }

const privateAuditField = /(email|phone|mobile|password|secret|token|address|cookie|session|authorization|credential|account|ifsc|upi)/i;
function sanitizeAuditMetadata(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const clean: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>).slice(0, 50)) {
    if (privateAuditField.test(key) || key.length > 80) continue;
    if (raw === null || typeof raw === "boolean" || (typeof raw === "number" && Number.isFinite(raw))) clean[key] = raw;
    else if (typeof raw === "string") clean[key] = raw.slice(0, 500);
    else if (Array.isArray(raw)) clean[key] = raw.slice(0, 20).map((item) => typeof item === "string" || typeof item === "number" || typeof item === "boolean" ? String(item).slice(0, 120) : "[record]");
    else if (typeof raw === "object") {
      const nested: Record<string, string | number | boolean | null> = {};
      for (const [nestedKey, nestedValue] of Object.entries(raw as Record<string, unknown>).slice(0, 30)) {
        if (privateAuditField.test(nestedKey)) continue;
        if (nestedValue === null || typeof nestedValue === "boolean" || (typeof nestedValue === "number" && Number.isFinite(nestedValue))) nested[nestedKey] = nestedValue;
        else if (typeof nestedValue === "string") nested[nestedKey] = nestedValue.slice(0, 160);
      }
      clean[key] = nested;
    }
  }
  return clean;
}

/** Reads the same authenticated audit source as getAuditLogs, without exposing raw metadata. */
export async function getAuditLogPage(input: AuditListOptions = {}): Promise<{ logs: AuditListRow[]; total: number; totalPages: number }> {
  const options = auditListSchema.parse(input);
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized: Administrator authentication required.");
  const supabase = createAdminClient();
  if (!supabase) throw new Error("Supabase admin client is not configured.");
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { logs: [], total: 0, totalPages: 1 };
  let query = supabase.from("audit_logs").select("id, actor_email, action, entity_type, entity_id, metadata, created_at", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.entityType && options.entityType !== "ALL") query = query.eq("entity_type", options.entityType);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const pattern = `%${search.replace(/\s+/g, "%")}%`;
    query = query.or(`actor_email.ilike.${pattern},action.ilike.${pattern},entity_type.ilike.${pattern},entity_id.ilike.${pattern},metadata->>customerName.ilike.${pattern},metadata->>companyName.ilike.${pattern},metadata->>projectName.ilike.${pattern},metadata->>projectCode.ilike.${pattern},metadata->>invoiceNumber.ilike.${pattern},metadata->>advanceNumber.ilike.${pattern},metadata->>paymentNumber.ilike.${pattern},metadata->>expenseNumber.ilike.${pattern},metadata->>reference.ilike.${pattern}`);
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch audit logs: ${error.message}`);
  const total = count ?? 0;
  return { logs: (data || []).map((row) => ({ id: String(row.id), actorEmail: String(row.actor_email), action: String(row.action), entityType: String(row.entity_type), entityId: row.entity_id ? String(row.entity_id) : null, metadata: sanitizeAuditMetadata(row.metadata), createdAt: String(row.created_at) })), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

type AuditExportRow = Omit<AuditListRow, "id">;
export async function getAuditLogsForExport(input: AuditListOptions = {}): Promise<AuditExportRow[]> {
  const first = await getAuditLogPage({ ...input, page: 1, limit: 200 });
  const logs = [...first.logs];
  for (let page = 2; page <= first.totalPages; page += 1) logs.push(...(await getAuditLogPage({ ...input, page, limit: 200 })).logs);
  return logs.map(({ actorEmail, action, entityType, entityId, metadata, createdAt }) => ({ actorEmail, action, entityType, entityId, metadata, createdAt }));
}

export interface AuditEntry {
  action: string;
  entityType:
    | "CUSTOMER"
    | "SERVICE"
    | "PROJECT"
    | "WORKER"
    | "SECURITY"
    | "INVOICE"
    | "ADVANCE_ORDER"
    | "EMI_PLAN"
    | "PAYMENT"
    | "REFUND"
    | "EXPENSE"
    | "LEAD"
    | "EVENT"
    | "FINANCE"
    | "REFERRAL"
    | "WEBSITE"
    | "SETTINGS"
    | "NOTIFICATION"
    | "RECRUITMENT"
    | "AGREEMENT"
    | "BILLING_OCCURRENCE";
  entityId?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAudit(entry: AuditEntry): Promise<void> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database unavailable: cannot record audit log.");
  }

  const session = await getAdminSession().catch(() => null);
  const actorEmail = session?.profile?.email || "system@cenexasystems.com";
  const actorId = session?.profile?.id || null;

  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actorId,
    actor_email: actorEmail,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId || null,
    metadata: entry.metadata || {},
  } as never);

  if (error) {
    console.error("Failed to record database audit log:", error.message);
  }
}

export async function getAuditLogs(limit = 100, entityId?: string) {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized: Administrator authentication required.");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  let query = supabase
    .from("audit_logs")
    .select("id, actor_email, action, entity_type, entity_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (entityId) query = query.eq("entity_id", entityId);
  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch audit logs: ${error.message}`);
  }

  return data || [];
}
