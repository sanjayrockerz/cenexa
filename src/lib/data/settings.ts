"use server";

import type { AgencySettingsEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

const DEFAULT_SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const SETTINGS_CACHE_TTL_MS = 30_000;
let cachedSettings: { value: AgencySettingsEntity; expiresAt: number } | null = null;

function mapSettingsRow(row: Record<string, unknown>): AgencySettingsEntity {
  const addressLine1 = row.address_line1 ? String(row.address_line1) : "";
  const addressParts = [
    row.address_line1,
    row.address_city,
    row.address_state,
    row.address_pincode,
    row.address_country,
  ]
    .filter(Boolean)
    .map(String);

  const displayName = String(row.company_name || row.agency_name || "Cenexa Systems");
  const fullAddress = addressLine1 || addressParts.join(", ");

  return {
    agencyName: String(row.agency_name || displayName),
    companyName: displayName,
    legalName: String(row.legal_name || displayName),
    gstin: String(row.gstin || ""),
    addressState: row.address_state ? String(row.address_state) : "",
    registeredAddress: fullAddress,
    email: String(row.billing_email || row.support_email || ""),
    phone: row.phone ? String(row.phone) : "",
    address: fullAddress,
    bankAccountHolder: row.bank_account_holder ? String(row.bank_account_holder) : "",
    bankName: row.bank_name ? String(row.bank_name) : "",
    accountNumber: row.account_number ? String(row.account_number) : "",
    ifscCode: row.ifsc_code ? String(row.ifsc_code) : "",
    bankBranch: row.bank_branch ? String(row.bank_branch) : "",
    gpayNumber: row.gpay_number ? String(row.gpay_number) : "",
    upiId: row.upi_id ? String(row.upi_id) : "",
    invoicePrefix: String(row.invoice_prefix || "INV"),
    customerPrefix: String(row.customer_prefix || "CUS"),
    workerPrefix: String(row.worker_prefix || "WRK-"),
    gstEnabled: row.gst_enabled === undefined ? true : Boolean(row.gst_enabled),
    defaultGstRate: Number(row.default_gst_rate ?? 18),
    defaultPaymentTermsDays: Number(row.default_payment_terms_days ?? 15),
    reminderLeadDays: Number(row.reminder_lead_days ?? 3),
    overdueEscalationDays: Number(row.overdue_escalation_days ?? 35),
    popupAlarmEnabled: row.popup_alarm_enabled === undefined ? true : Boolean(row.popup_alarm_enabled),
    soundAlarmEnabled: row.sound_alarm_enabled === undefined ? true : Boolean(row.sound_alarm_enabled),
    otpTimeoutMinutes: Number(row.otp_timeout_minutes ?? 15),
    logoPath: row.logo_path ? String(row.logo_path) : undefined,
    enableAuditLogging: true,
  };
}

export async function getAgencySettings(): Promise<AgencySettingsEntity> {
  const { supabase } = await requireAdminSession();

  if (cachedSettings && Date.now() < cachedSettings.expiresAt) {
    return cachedSettings.value;
  }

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

  const mapped = mapSettingsRow(data as Record<string, unknown>);
  cachedSettings = { value: mapped, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
  return mapped;
}

export async function updateAgencySettings(
  input: Partial<AgencySettingsEntity>
): Promise<AgencySettingsEntity> {
  const { supabase, session } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: session.profile.id,
  };

  if (input.companyName !== undefined) {
    patch.company_name = input.companyName.trim();
    patch.agency_name = input.agencyName?.trim() || input.companyName.trim();
  }
  if (input.agencyName !== undefined) patch.agency_name = input.agencyName.trim();
  if (input.legalName !== undefined) patch.legal_name = input.legalName.trim();
  if (input.gstin !== undefined) patch.gstin = input.gstin.trim().toUpperCase();
  if (input.addressState !== undefined) patch.address_state = input.addressState.trim();
  if (input.email !== undefined) patch.billing_email = input.email.trim();
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.registeredAddress !== undefined) patch.address_line1 = input.registeredAddress.trim();
  if (input.address !== undefined) patch.address_line1 = input.address.trim();
  if (input.bankAccountHolder !== undefined) patch.bank_account_holder = input.bankAccountHolder.trim();
  if (input.bankName !== undefined) patch.bank_name = input.bankName.trim();
  if (input.accountNumber !== undefined) patch.account_number = input.accountNumber.trim();
  if (input.ifscCode !== undefined) patch.ifsc_code = input.ifscCode.trim().toUpperCase();
  if (input.bankBranch !== undefined) patch.bank_branch = input.bankBranch.trim();
  if (input.gpayNumber !== undefined) patch.gpay_number = input.gpayNumber.trim();
  if (input.upiId !== undefined) patch.upi_id = input.upiId.trim();
  if (input.invoicePrefix !== undefined) patch.invoice_prefix = input.invoicePrefix.trim();
  if (input.customerPrefix !== undefined) patch.customer_prefix = input.customerPrefix.trim();
  if (input.workerPrefix !== undefined) patch.worker_prefix = input.workerPrefix.trim();
  if (input.gstEnabled !== undefined) patch.gst_enabled = Boolean(input.gstEnabled);
  if (input.defaultGstRate !== undefined) patch.default_gst_rate = Number(input.defaultGstRate);
  if (input.defaultPaymentTermsDays !== undefined) {
    patch.default_payment_terms_days = Number(input.defaultPaymentTermsDays);
  }
  if (input.reminderLeadDays !== undefined) patch.reminder_lead_days = Number(input.reminderLeadDays);
  if (input.overdueEscalationDays !== undefined) patch.overdue_escalation_days = Number(input.overdueEscalationDays);
  if (input.popupAlarmEnabled !== undefined) patch.popup_alarm_enabled = Boolean(input.popupAlarmEnabled);
  if (input.soundAlarmEnabled !== undefined) patch.sound_alarm_enabled = Boolean(input.soundAlarmEnabled);
  if (input.otpTimeoutMinutes !== undefined) patch.otp_timeout_minutes = Number(input.otpTimeoutMinutes);
  if (input.logoPath !== undefined) patch.logo_path = input.logoPath || null;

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
    entityId: DEFAULT_SETTINGS_ID,
    metadata: { actor: session.profile.email, companyName: (data as Record<string, unknown>).company_name },
  });

  const mapped = mapSettingsRow(data as Record<string, unknown>);
  cachedSettings = { value: mapped, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
  return mapped;
}
