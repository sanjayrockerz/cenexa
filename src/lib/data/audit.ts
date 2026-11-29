import { getSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { getDb, saveDb } from "./db";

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
  | "SETTINGS";
  entityId?: string;
  metadata?: Record<string, unknown>;
}

export const MEMORY_AUDIT_LOGS: Array<AuditEntry & { id: string; actorEmail: string; timestamp: string }> = [];

export async function recordAudit(entry: AuditEntry): Promise<void> {
  const actorEmail = "admin@cenexa.com";
  const timestamp = new Date().toISOString();
  const id = "aud-" + Math.random().toString(36).substring(2, 9);

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        await (supabase.from("audit_logs") as unknown as { insert: (row: Record<string, unknown>) => Promise<unknown> }).insert({
          actor_email: actorEmail,
          action: entry.action,
          entity_type: entry.entityType,
          entity_id: entry.entityId,
          metadata: entry.metadata,
        });
        return;
      }
    } catch (err) {
      console.error("Failed to record database audit log:", err);
    }
  }

  // Persistent local audit logging
  try {
    const db = getDb();
    const record = {
      id,
      actorEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      timestamp,
    };
    db.audit_logs.unshift(record);
    saveDb(db);
    MEMORY_AUDIT_LOGS.unshift(record);
  } catch (err) {
    MEMORY_AUDIT_LOGS.unshift({
      id,
      actorEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      timestamp,
    });
  }
}
