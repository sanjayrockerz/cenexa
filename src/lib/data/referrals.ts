"use server";

import type { ReferralPartnerEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

export async function getReferralPartners(): Promise<ReferralPartnerEntity[]> {
  const { supabase } = await requireAdminSession();

  const [{ data: rows, error }, { data: cusRows }] = await Promise.all([
    supabase.from("referral_partners").select("*").order("created_at", { ascending: false }),
    supabase.from("customers").select("id, company_name"),
  ]);

  if (error) throw new Error(`Failed to fetch referral partners: ${error.message}`);

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  return ((rows || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    partnerCode: String(r.partner_code),
    partnerName: String(r.partner_name),
    contactPhone: r.contact_phone ? String(r.contact_phone) : undefined,
    contactEmail: r.contact_email ? String(r.contact_email) : undefined,
    referredCustomerId: r.referred_customer_id ? String(r.referred_customer_id) : undefined,
    referredCustomerName: r.referred_customer_id
      ? cusMap.get(String(r.referred_customer_id)) || "Customer"
      : "General Referral",
    commissionType: String(r.commission_type) as ReferralPartnerEntity["commissionType"],
    commissionValue: Number(r.commission_value || 0),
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
  referredCustomerId?: string;
  referredCustomerName?: string;
  commissionType: "PERCENTAGE" | "FLAT";
  commissionValue: number;
  earnedPaise?: number;
}): Promise<ReferralPartnerEntity> {
  const { supabase } = await requireAdminSession();
  const partnerCode = await generateNextCode(supabase, "referral_partners", "partner_code", "REF-");
  const initialEarned = input.earnedPaise ?? 0;

  const { data, error } = await supabase
    .from("referral_partners")
    .insert({
      partner_code: partnerCode,
      partner_name: input.partnerName,
      contact_phone: input.contactPhone || null,
      contact_email: input.contactEmail || null,
      referred_customer_id: input.referredCustomerId || null,
      commission_type: input.commissionType,
      commission_value: input.commissionValue,
      earned_paise: initialEarned,
      paid_paise: 0,
      balance_paise: initialEarned,
      status: "ACTIVE",
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create referral partner.");

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "CREATE_REFERRAL_PARTNER", entityType: "REFERRAL", entityId: id });
  const list = await getReferralPartners();
  return list.find((p) => p.id === id)!;
}

export async function recordReferralPayout(
  partnerId: string,
  amountPaise: number,
  paymentMode: string,
  _referenceNote?: string
): Promise<ReferralPartnerEntity | null> {
  const { supabase } = await requireAdminSession();
  const list = await getReferralPartners();
  const partner = list.find((p) => p.id === partnerId);
  if (!partner) return null;

  if (amountPaise <= 0 || amountPaise > partner.balancePaise) {
    throw new Error("Invalid payout amount: exceeds referral commission balance.");
  }

  await supabase.from("referral_payouts").insert({
    partner_id: partnerId,
    amount_paise: amountPaise,
    payment_mode: paymentMode,
    payout_date: new Date().toISOString().split("T")[0],
  } as never);

  const newPaid = partner.paidPaise + amountPaise;
  const newBalance = partner.earnedPaise - newPaid;
  const status = newBalance === 0 ? "SETTLED" : "ACTIVE";

  await supabase
    .from("referral_partners")
    .update({ paid_paise: newPaid, balance_paise: newBalance, status } as never)
    .eq("id", partnerId);

  await recordAudit({
    action: "RECORD_REFERRAL_PAYOUT",
    entityType: "REFERRAL",
    entityId: partnerId,
    metadata: { amountPaise, paymentMode },
  });

  const updated = await getReferralPartners();
  return updated.find((p) => p.id === partnerId) || null;
}
