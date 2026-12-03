"use server";

import type { AgencySettingsEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

const DEFAULT_SETTINGS_ID = "00000000-0000-0000-0000-000000000001";

function mapSettingsRow(row: Record<string, unknown>): AgencySettingsEntity {
  const addressParts = [
    row.address_line1,
    row.address_city,
    row.address_state,
    row.address_pincode,
    row.address_country,
  ]
    .filter(Boolean)
    .map(String);

  return {
    agencyName: String(row.agency_name || "Cenexa Systems"),
    companyName: String(row.legal_name || row.agency_name || "Cenexa Systems"),
    legalName: String(row.legal_name || "Cenexa Systems"),
    gstin: String(row.gstin || ""),
    registeredAddress: addressParts.join(", "),
    email: String(row.billing_email || row.support_email || ""),
    phone: "",
    address: addressParts.join(", "),
    invoicePrefix: String(row.invoice_prefix || "INV"),
    defaultGstRate: 18,
    defaultPaymentTermsDays: Number(row.default_payment_terms_days ?? 15),
    reminderLeadDays: 3,
    otpTimeoutMinutes: 15,
    enableAuditLogging: true,
  };
}

export async function getAgencySettings(): Promise<AgencySettingsEntity> {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("agency_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load agency settings: ${error.message}`);
  }

  if (!data) {
    throw new Error("Agency settings record not found in database.");
  }

  return mapSettingsRow(data as Record<string, unknown>);
}

export async function updateAgencySettings(
  input: Partial<AgencySettingsEntity>
): Promise<AgencySettingsEntity> {
  const { supabase, session } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: session.profile.id,
  };

  if (input.agencyName !== undefined) patch.agency_name = input.agencyName;
  if (input.companyName !== undefined) patch.legal_name = input.companyName;
  if (input.legalName !== undefined) patch.legal_name = input.legalName;
  if (input.gstin !== undefined) patch.gstin = input.gstin;
  if (input.invoicePrefix !== undefined) patch.invoice_prefix = input.invoicePrefix;
  if (input.defaultPaymentTermsDays !== undefined) {
    patch.default_payment_terms_days = input.defaultPaymentTermsDays;
  }
  if (input.email !== undefined) patch.billing_email = input.email;
  if (input.registeredAddress !== undefined) {
    patch.address_line1 = input.registeredAddress;
  }

  const { data, error } = await supabase
    .from("agency_settings")
    .update(patch as never)
    .eq("id", DEFAULT_SETTINGS_ID)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to update agency settings: ${error?.message || "Unknown error"}`);
  }

  await recordAudit({
    action: "UPDATE_AGENCY_SETTINGS",
    entityType: "SETTINGS",
    metadata: { updatedFields: Object.keys(input) },
  });

  return mapSettingsRow(data as Record<string, unknown>);
}
