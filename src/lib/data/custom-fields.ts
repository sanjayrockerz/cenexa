"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "@/lib/data/audit";

export type CustomFieldModule = "BILLING" | "CUSTOMER" | "WORKER" | "EXPENSE" | "LEAD";
export type CustomFieldType = "TEXT" | "NUMBER" | "DATE" | "DROPDOWN" | "FILE";

export interface CustomFieldDefinition {
  id: string;
  targetModule: CustomFieldModule;
  fieldKey: string;
  label: string;
  fieldType: CustomFieldType;
  isRequired: boolean;
  options: string[];
  sortOrder: number;
  isActive: boolean;
}

export async function getCustomFieldDefinitions(
  targetModule?: CustomFieldModule,
  activeOnly = false
): Promise<CustomFieldDefinition[]> {
  const { supabase } = await requireAdminSession();
  let q = supabase.from("custom_field_definitions").select("*").order("sort_order").order("created_at");
  if (targetModule) q = q.eq("target_module", targetModule);
  if (activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    targetModule: String(r.target_module) as CustomFieldModule,
    fieldKey: String(r.field_key),
    label: String(r.label),
    fieldType: String(r.field_type) as CustomFieldType,
    isRequired: Boolean(r.is_required),
    options: Array.isArray(r.options) ? r.options.map(String) : [],
    sortOrder: Number(r.sort_order || 0),
    isActive: Boolean(r.is_active),
  }));
}

export async function createCustomFieldDefinition(input: {
  targetModule: CustomFieldModule;
  label: string;
  fieldType: CustomFieldType;
  isRequired?: boolean;
  options?: string[];
  sortOrder?: number;
}): Promise<CustomFieldDefinition> {
  const { supabase } = await requireAdminSession();
  const label = input.label.trim();
  if (!label) throw new Error("Field label is required.");
  const fieldKey = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || `field_${Date.now()}`;

  const { data, error } = await supabase
    .from("custom_field_definitions")
    .insert({
      target_module: input.targetModule,
      field_key: fieldKey,
      label,
      field_type: input.fieldType,
      is_required: Boolean(input.isRequired),
      options: input.options || [],
      sort_order: input.sortOrder ?? 0,
      is_active: true,
    } as never)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Failed to create custom field.");

  await recordAudit({
    action: "CREATE_CUSTOM_FIELD",
    entityType: "SETTINGS",
    entityId: String((data as { id: string }).id),
    metadata: { targetModule: input.targetModule, label, fieldType: input.fieldType },
  });

  const r = data as Record<string, unknown>;
  return {
    id: String(r.id),
    targetModule: String(r.target_module) as CustomFieldModule,
    fieldKey: String(r.field_key),
    label: String(r.label),
    fieldType: String(r.field_type) as CustomFieldType,
    isRequired: Boolean(r.is_required),
    options: Array.isArray(r.options) ? r.options.map(String) : [],
    sortOrder: Number(r.sort_order || 0),
    isActive: Boolean(r.is_active),
  };
}

export async function toggleCustomFieldActive(id: string, isActive: boolean): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("custom_field_definitions")
    .update({ is_active: isActive, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getCustomFieldValues(targetModule: CustomFieldModule, entityId: string) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("custom_field_values")
    .select("definition_id, value_text")
    .eq("target_module", targetModule)
    .eq("entity_id", entityId);
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const row of (data || []) as { definition_id: string; value_text: string | null }[]) {
    out[row.definition_id] = row.value_text || "";
  }
  return out;
}

export async function saveCustomFieldValues(
  targetModule: CustomFieldModule,
  entityId: string,
  values: Record<string, string>
): Promise<void> {
  const { supabase } = await requireAdminSession();
  const defs = await getCustomFieldDefinitions(targetModule, true);
  const defById = new Map(defs.map((d) => [d.id, d]));

  for (const def of defs) {
    const val = (values[def.id] || "").trim();
    if (def.isRequired && !val) {
      throw new Error(`Custom field "${def.label}" is required.`);
    }
    if (def.fieldType === "NUMBER" && val && Number.isNaN(Number(val))) {
      throw new Error(`Custom field "${def.label}" must be a valid number.`);
    }
    if (def.fieldType === "FILE" && val) {
      if (!val.startsWith("att:")) {
        throw new Error(`Custom field "${def.label}" must reference an uploaded private storage attachment.`);
      }
      const attachmentId = val.slice(4).split("|")[0].trim();
      const { data: att, error: attErr } = await supabase
        .from("private_attachments")
        .select("id, target_module, field_definition_id, record_id")
        .eq("id", attachmentId)
        .maybeSingle();
      if (attErr || !att) {
        throw new Error(`Uploaded file for "${def.label}" was not found.`);
      }
      const row = att as {
        id: string;
        target_module: string;
        field_definition_id: string | null;
        record_id: string | null;
      };
      if (row.target_module !== targetModule || row.field_definition_id !== def.id) {
        throw new Error(`Uploaded file for "${def.label}" does not match this module/field.`);
      }
      if (row.record_id && row.record_id !== entityId) {
        throw new Error(`Uploaded file for "${def.label}" is already bound to another record.`);
      }

      // Preserve historical replaced attachments rather than deleting
      await supabase
        .from("private_attachments")
        .update({ status: "REPLACED" } as never)
        .eq("target_module", targetModule)
        .eq("field_definition_id", def.id)
        .eq("record_id", entityId)
        .neq("id", attachmentId);

      await supabase
        .from("private_attachments")
        .update({
          record_id: entityId,
          status: "BOUND",
          bound_at: new Date().toISOString(),
        } as never)
        .eq("id", attachmentId);
    }
  }

  // Also ensure any FILE value for inactive definitions still preserves existing values cleanly
  const upserts = Object.entries(values)
    .filter(([definitionId]) => defById.has(definitionId) || values[definitionId])
    .map(([definitionId, valueText]) => ({
      definition_id: definitionId,
      target_module: targetModule,
      entity_id: entityId,
      value_text: valueText,
      updated_at: new Date().toISOString(),
    }));
  if (upserts.length === 0) return;
  const { error } = await supabase
    .from("custom_field_values")
    .upsert(upserts as never, { onConflict: "definition_id,entity_id" });
  if (error) throw new Error(error.message);
}
