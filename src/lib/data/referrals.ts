"use server";

import type { ReferralPartnerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { aggregateReferralMonthlyActivity, type ReferralMonthlySummary } from "@/lib/admin-controls/referral-monthly";
import { generateNextCode } from "./code-seq";
import { z } from "zod";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

export interface ExtendedReferralPartnerEntity extends ReferralPartnerEntity {
  referrerCustomerId?: string;
  policyType: "FIRST_ORDER" | "RECURRING" | "CAPPED";
  capPaise?: number;
  effectiveFrom?: string;
  effectiveTo?: string;
}

const referralListSchema = z.object({
  status: z.enum(["ALL", "ACTIVE", "SETTLED"]).optional(), query: z.string().max(200).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type ReferralListOptions = z.infer<typeof referralListSchema>;

export async function getReferralPartnerPage(input: ReferralListOptions = {}): Promise<{ partners: ExtendedReferralPartnerEntity[]; total: number; totalPages: number }> {
  const options = referralListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const bounds = toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { partners: [], total: 0, totalPages: 1 };
  let customerIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const customers = await supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201);
    if (customers.error) throw new Error("Unable to search referral customers.");
    if ((customers.data?.length || 0) > 200) throw new Error("Search matches too many customers. Enter a more specific term.");
    customerIds = (customers.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("referral_partners").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (bounds.from) query = query.gte("created_at", bounds.from);
  if (bounds.toExclusive) query = query.lt("created_at", bounds.toExclusive);
  if (search) {
    const clauses = [`partner_code.ilike.%${search}%`, `partner_name.ilike.%${search}%`, `contact_phone.ilike.%${search}%`, `contact_email.ilike.%${search}%`, `referred_customer_name.ilike.%${search}%`];
    if (customerIds.length) { clauses.push(`referrer_customer_id.in.(${customerIds.join(",")})`); clauses.push(`referred_customer_id.in.(${customerIds.join(",")})`); }
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch referral partners: ${error.message}`);
  const rows = (data || []) as Record<string, unknown>[];
  const referredIds = [...new Set(rows.flatMap((row) => row.referred_customer_id ? [String(row.referred_customer_id)] : []))];
  const customerRows = referredIds.length ? await supabase.from("customers").select("id, company_name").in("id", referredIds) : { data: [], error: null };
  if (customerRows.error) throw new Error("Unable to load referral customer names.");
  const customerMap = new Map((customerRows.data || []).map((row) => [String(row.id), String(row.company_name)]));
  const partners = rows.map((row): ExtendedReferralPartnerEntity => ({
    id: String(row.id), partnerCode: String(row.partner_code), partnerName: String(row.partner_name),
    contactPhone: row.contact_phone ? String(row.contact_phone) : undefined, contactEmail: row.contact_email ? String(row.contact_email) : undefined,
    referrerCustomerId: row.referrer_customer_id ? String(row.referrer_customer_id) : undefined,
    referredCustomerId: row.referred_customer_id ? String(row.referred_customer_id) : undefined,
    referredCustomerName: row.referred_customer_id ? customerMap.get(String(row.referred_customer_id)) || "Customer" : row.referred_customer_name ? String(row.referred_customer_name) : "General Referral",
    commissionType: String(row.commission_type) as ReferralPartnerEntity["commissionType"], commissionValue: Number(row.commission_value || 0),
    policyType: String(row.policy_type || "FIRST_ORDER") as ExtendedReferralPartnerEntity["policyType"], capPaise: row.cap_paise === null || row.cap_paise === undefined ? undefined : Number(row.cap_paise),
    effectiveFrom: row.effective_from ? String(row.effective_from) : undefined, effectiveTo: row.effective_to ? String(row.effective_to) : undefined,
    earnedPaise: Number(row.earned_paise || 0), paidPaise: Number(row.paid_paise || 0), balancePaise: Number(row.balance_paise || 0), status: String(row.status) as ReferralPartnerEntity["status"], createdAt: String(row.created_at),
  }));
  const total = count ?? 0;
  return { partners, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getReferralPartnersForExport(input: ReferralListOptions = {}): Promise<ExtendedReferralPartnerEntity[]> {
  const first = await getReferralPartnerPage({ ...input, page: 1, limit: 200 });
  const result = [...first.partners];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getReferralPartnerPage({ ...input, page, limit: 200 })).partners);
  return result;
}

export interface ReferralCommissionEvent {
  id: string;
  partnerId: string;
  paymentId?: string;
  invoiceId?: string;
  eventType: "ACCRUAL" | "REVERSAL_ADJUSTMENT";
  amountPaise: number;
  notes?: string;
  eventDate: string;
  createdAt: string;
}

export interface ReferralPayoutRecord {
  id: string;
  partnerId: string;
  amountPaise: number;
  paymentMode: string;
  payoutDate: string;
  referenceNote?: string;
}

export async function getReferralPayouts(): Promise<ReferralPayoutRecord[]> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase.from("referral_payouts").select("id, partner_id, amount_paise, payment_mode, payout_date, reference_note").order("payout_date", { ascending: false });
  if (error) throw new Error(`Failed to fetch referral payouts: ${error.message}`);
  return ((data || []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id), partnerId: String(row.partner_id), amountPaise: Number(row.amount_paise || 0),
    paymentMode: String(row.payment_mode), payoutDate: String(row.payout_date), referenceNote: row.reference_note ? String(row.reference_note) : undefined,
  }));
}

export async function getReferralPartners(referredCustomerId?: string): Promise<ExtendedReferralPartnerEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase.from("referral_partners").select("*").order("created_at", { ascending: false }).order("id", { ascending: false });
  if (referredCustomerId) query = query.eq("referred_customer_id", referredCustomerId);

  const rows: Record<string, unknown>[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed to fetch referral partners: ${error.message}`);
    rows.push(...((data || []) as Record<string, unknown>[]));
    if ((data || []).length < pageSize) break;
  }

  const customerIds = [...new Set(rows.flatMap((row) => row.referred_customer_id ? [String(row.referred_customer_id)] : []))];
  const customerChunks = Array.from({ length: Math.ceil(customerIds.length / pageSize) }, (_, index) => customerIds.slice(index * pageSize, (index + 1) * pageSize));
  const customerResults = await Promise.all(customerChunks.map((ids) => supabase.from("customers").select("id, company_name").in("id", ids)));
  const customerError = customerResults.find((result) => result.error)?.error;
  if (customerError) throw new Error(`Failed to fetch referral customers: ${customerError.message}`);
  const cusRows = customerResults.flatMap((result) => result.data || []);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    partnerCode: String(r.partner_code),
    partnerName: String(r.partner_name),
    contactPhone: r.contact_phone ? String(r.contact_phone) : undefined,
    contactEmail: r.contact_email ? String(r.contact_email) : undefined,
    referrerCustomerId: r.referrer_customer_id ? String(r.referrer_customer_id) : undefined,
    referredCustomerId: r.referred_customer_id ? String(r.referred_customer_id) : undefined,
    referredCustomerName: r.referred_customer_id
      ? cusMap.get(String(r.referred_customer_id)) || "Customer"
      : r.referred_customer_name
      ? String(r.referred_customer_name)
      : "General Referral",
    commissionType: String(r.commission_type) as ReferralPartnerEntity["commissionType"],
    commissionValue: Number(r.commission_value || 0),
    policyType: String(r.policy_type || "FIRST_ORDER") as ExtendedReferralPartnerEntity["policyType"],
    capPaise: r.cap_paise !== null && r.cap_paise !== undefined ? Number(r.cap_paise) : undefined,
    effectiveFrom: r.effective_from ? String(r.effective_from) : undefined,
    effectiveTo: r.effective_to ? String(r.effective_to) : undefined,
    earnedPaise: Number(r.earned_paise || 0),
    paidPaise: Number(r.paid_paise || 0),
    balancePaise: Number(r.balance_paise || 0),
    status: String(r.status) as ReferralPartnerEntity["status"],
    createdAt: String(r.created_at),
  }));
}

export async function createReferralPartner(input: {
  partnerName: string;
  contactPhone?: string;
  contactEmail?: string;
  referrerCustomerId?: string;
  referredCustomerId?: string;
  referredCustomerName?: string;
  commissionType: "PERCENTAGE" | "FLAT";
  commissionValue: number;
  policyType?: "FIRST_ORDER" | "RECURRING" | "CAPPED";
  capPaise?: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  earnedPaise?: number;
  idempotencyKey?: string;
}): Promise<ExtendedReferralPartnerEntity> {
  const { supabase } = await requireAdminSession();
  if (!input.partnerName.trim()) throw new Error("Referral partner name is required.");
  if (!input.referredCustomerId) {
    throw new Error("Select the existing referred customer so eligible receipts can be attributed.");
  }
  if (!Number.isFinite(input.commissionValue) || input.commissionValue <= 0) {
    throw new Error("Commission value must be greater than zero.");
  }
  if (input.commissionType === "PERCENTAGE" && input.commissionValue > 100) {
    throw new Error("Percentage commission cannot exceed 100%.");
  }
  if (input.policyType === "CAPPED" && (!input.capPaise || input.capPaise <= 0)) {
    throw new Error("A positive cap is required for capped commission policies.");
  }
  if (input.idempotencyKey) {
    const { data: existing } = await supabase.from("referral_partners").select("id")
      .eq("idempotency_key", input.idempotencyKey).maybeSingle();
    if (existing) {
      const list = await getReferralPartners();
      const replay = list.find((partner) => partner.id === String((existing as { id: string }).id));
      if (replay) return replay;
      throw new Error("Referral partner was saved, but could not be reloaded. Refresh before retrying.");
    }
  }
  const partnerCode = await generateNextCode(supabase, "referral_partners", "partner_code", "REF-");
  const initialEarned = input.earnedPaise ?? 0;

  const { data, error } = await supabase
    .from("referral_partners")
    .insert({
      partner_code: partnerCode,
      partner_name: input.partnerName.trim(),
      contact_phone: input.contactPhone?.trim() || null,
      contact_email: input.contactEmail?.trim() || null,
      referrer_customer_id: input.referrerCustomerId || null,
      referred_customer_id: input.referredCustomerId || null,
      referred_customer_name: input.referredCustomerName?.trim() || "Customer",
      commission_type: input.commissionType,
      commission_value: input.commissionValue,
      policy_type: input.policyType || "FIRST_ORDER",
      cap_paise: input.capPaise ?? null,
      effective_from: input.effectiveFrom || null,
      effective_to: input.effectiveTo || null,
      earned_paise: initialEarned,
      paid_paise: 0,
      balance_paise: initialEarned,
      status: "ACTIVE",
      idempotency_key: input.idempotencyKey || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505" && input.idempotencyKey) {
      const { data: existing } = await supabase.from("referral_partners").select("id")
        .eq("idempotency_key", input.idempotencyKey).maybeSingle();
      if (existing) {
        const list = await getReferralPartners();
        const replay = list.find((partner) => partner.id === String((existing as { id: string }).id));
        if (replay) return replay;
      }
    }
    throw new Error(error?.message || "Failed to create referral partner.");
  }

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "CREATE_REFERRAL_PARTNER", entityType: "REFERRAL", entityId: id });
  const list = await getReferralPartners();
  return list.find((p) => p.id === id)!;
}

export async function getReferralCommissionEvents(options?: { dateFrom?: string; dateTo?: string }): Promise<ReferralCommissionEvent[]> {
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options?.dateFrom, to: options?.dateTo });
  const rows: Record<string, unknown>[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    let query = supabase
      .from("referral_commissions")
      .select("id, partner_id, payment_id, invoice_id, event_type, amount_paise, notes, event_date, created_at")
      .order("event_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (options?.dateFrom) query = query.gte("event_date", options.dateFrom);
    if (options?.dateTo) query = query.lte("event_date", options.dateTo);
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Failed to fetch referral commission ledger: ${error.message}`);
    rows.push(...(data || []) as Record<string, unknown>[]);
    if ((data || []).length < pageSize) break;
  }
  return rows.map((row) => ({
    id: String(row.id),
    partnerId: String(row.partner_id),
    paymentId: row.payment_id ? String(row.payment_id) : undefined,
    invoiceId: row.invoice_id ? String(row.invoice_id) : undefined,
    eventType: String(row.event_type) as ReferralCommissionEvent["eventType"],
    amountPaise: Number(row.amount_paise || 0),
    notes: row.notes ? String(row.notes) : undefined,
    eventDate: String(row.event_date),
    createdAt: String(row.created_at),
  }));
}

export async function getReferralMonthlySummary(): Promise<ReferralMonthlySummary[]> {
  const { supabase } = await requireAdminSession();
  const readCommissions = async () => {
    const rows: { amount_paise: number; event_type: string; event_date: string }[] = [];
    for (let offset = 0; ; offset += 200) {
      const result = await supabase.from("referral_commissions").select("amount_paise, event_type, event_date").order("id").range(offset, offset + 199);
      if (result.error) throw new Error(`Failed to load referral commissions: ${result.error.message}`);
      rows.push(...(result.data || []));
      if ((result.data?.length || 0) < 200) break;
    }
    return rows;
  };
  const readPayouts = async () => {
    const rows: { amount_paise: number; payout_date: string }[] = [];
    for (let offset = 0; ; offset += 200) {
      const result = await supabase.from("referral_payouts").select("amount_paise, payout_date").order("id").range(offset, offset + 199);
      if (result.error) throw new Error(`Failed to load referral payouts: ${result.error.message}`);
      rows.push(...(result.data || []));
      if ((result.data?.length || 0) < 200) break;
    }
    return rows;
  };
  const [commissions, payouts] = await Promise.all([readCommissions(), readPayouts()]);

  return aggregateReferralMonthlyActivity(commissions, payouts);
}

export async function accrueReferralCommission(input: {
  partnerId: string;
  paymentId?: string;
  invoiceId?: string;
  baseAmountPaise: number;
  notes?: string;
  idempotencyKey?: string;
}): Promise<ExtendedReferralPartnerEntity> {
  const { session, supabase } = await requireAdminSession();
  const list = await getReferralPartners();
  const partner = list.find((p) => p.id === input.partnerId);
  if (!partner) {
    throw new Error("Referral partner not found.");
  }

  const today = new Date().toISOString().split("T")[0];
  if (partner.effectiveFrom && today < partner.effectiveFrom) {
    throw new Error(`Referral agreement is not effective until ${partner.effectiveFrom}.`);
  }
  if (partner.effectiveTo && today > partner.effectiveTo) {
    throw new Error(`Referral agreement expired on ${partner.effectiveTo}.`);
  }

  if (input.idempotencyKey) {
    const { data: existing } = await supabase
      .from("referral_commissions")
      .select("id")
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();
    if (existing) return partner;
  }

  if (partner.policyType === "FIRST_ORDER") {
    const { count } = await supabase
      .from("referral_commissions")
      .select("id", { count: "exact", head: true })
      .eq("partner_id", partner.id)
      .eq("event_type", "ACCRUAL");
    if ((count || 0) > 0) {
      throw new Error("FIRST_ORDER referral policy already accrued for this partner.");
    }
  }

  let accrued =
    partner.commissionType === "PERCENTAGE"
      ? Math.round((input.baseAmountPaise * partner.commissionValue) / 100)
      : Math.round(partner.commissionValue * 100);

  if (partner.policyType === "CAPPED" && partner.capPaise !== undefined) {
    const remainingCap = Math.max(0, partner.capPaise - partner.earnedPaise);
    accrued = Math.min(accrued, remainingCap);
    if (accrued <= 0) {
      throw new Error("Referral commission cap has already been reached.");
    }
  }

  if (accrued <= 0) {
    throw new Error("Calculated commission accrual must be greater than zero.");
  }

  const { error: insErr } = await supabase.from("referral_commissions").insert({
    partner_id: partner.id,
    payment_id: input.paymentId || null,
    invoice_id: input.invoiceId || null,
    event_type: "ACCRUAL",
    amount_paise: accrued,
    notes: input.notes?.trim() || null,
    idempotency_key: input.idempotencyKey || null,
    actor_email: session.profile.email,
    event_date: today,
  } as never);

  if (insErr) {
    if (insErr.code === "23505") {
      throw new Error("Duplicate commission accrual blocked for this payment.");
    }
    throw new Error(insErr.message);
  }

  const newEarned = partner.earnedPaise + accrued;
  const newBalance = Math.max(0, newEarned - partner.paidPaise);
  await supabase
    .from("referral_partners")
    .update({
      earned_paise: newEarned,
      balance_paise: newBalance,
      status: newBalance === 0 ? "SETTLED" : "ACTIVE",
    } as never)
    .eq("id", partner.id);

  await recordAudit({
    action: "ACCRUE_REFERRAL_COMMISSION",
    entityType: "REFERRAL",
    entityId: partner.id,
    metadata: { accruedPaise: accrued, paymentId: input.paymentId },
  });

  const updated = await getReferralPartners();
  return updated.find((p) => p.id === partner.id)!;
}

export async function reverseReferralCommission(input: {
  partnerId: string;
  amountPaise: number;
  notes: string;
  paymentId?: string;
}): Promise<ExtendedReferralPartnerEntity> {
  const { session, supabase } = await requireAdminSession();
  const list = await getReferralPartners();
  const partner = list.find((p) => p.id === input.partnerId);
  if (!partner) throw new Error("Referral partner not found.");

  if (input.amountPaise <= 0 || input.amountPaise > partner.earnedPaise) {
    throw new Error("Reversal amount exceeds total earned commission.");
  }

  await supabase.from("referral_commissions").insert({
    partner_id: partner.id,
    payment_id: input.paymentId || null,
    event_type: "REVERSAL_ADJUSTMENT",
    amount_paise: input.amountPaise,
    notes: input.notes.trim(),
    actor_email: session.profile.email,
    event_date: new Date().toISOString().split("T")[0],
  } as never);

  const newEarned = Math.max(0, partner.earnedPaise - input.amountPaise);
  const newBalance = Math.max(0, newEarned - partner.paidPaise);
  await supabase
    .from("referral_partners")
    .update({
      earned_paise: newEarned,
      balance_paise: newBalance,
      status: newBalance === 0 ? "SETTLED" : "ACTIVE",
    } as never)
    .eq("id", partner.id);

  await recordAudit({
    action: "REVERSE_REFERRAL_COMMISSION",
    entityType: "REFERRAL",
    entityId: partner.id,
    metadata: { reversedPaise: input.amountPaise, notes: input.notes },
  });

  const updated = await getReferralPartners();
  return updated.find((p) => p.id === partner.id)!;
}

export async function recordReferralPayout(
  partnerId: string,
  amountPaise: number,
  paymentMode: string,
  referenceNote?: string,
  idempotencyKey?: string
): Promise<ExtendedReferralPartnerEntity | null> {
  const { supabase } = await requireAdminSession();

  const { error } = await supabase.rpc("record_referral_payout_atomic", {
    p_partner_id: partnerId,
    p_amount_paise: amountPaise,
    p_payment_mode: paymentMode,
    p_reference_note: referenceNote?.trim() || null,
    p_idempotency_key: idempotencyKey || null,
  } as never);

  if (error) {
    throw new Error(error.message);
  }

  const normalizedMode = paymentMode === "UPI_QR" ? "UPI" : paymentMode;
  await recordAudit({
    action: "RECORD_REFERRAL_PAYOUT",
    entityType: "REFERRAL",
    entityId: partnerId,
    metadata: { amountPaise, paymentMode: normalizedMode },
  });

  const updated = await getReferralPartners();
  return updated.find((p) => p.id === partnerId) || null;
}
