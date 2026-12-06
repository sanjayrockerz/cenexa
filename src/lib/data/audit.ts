"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminSession } from "@/lib/auth/actions";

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
