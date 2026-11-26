import { ReferralPartnerEntity } from "@/types/admin";
import { INITIAL_REFERRAL_PARTNERS } from "./master-data-fixtures";
import { recordAudit } from "./audit";

const inMemoryPartners: ReferralPartnerEntity[] = [...INITIAL_REFERRAL_PARTNERS];
let partnerCounter = 103;

export async function getReferralPartners(): Promise<ReferralPartnerEntity[]> {
  return inMemoryPartners;
}

export async function createReferralPartner(
  input: Omit<ReferralPartnerEntity, "id" | "partnerCode" | "earnedPaise" | "paidPaise" | "balancePaise" | "status" | "createdAt">
): Promise<ReferralPartnerEntity> {
  const code = `REF-P-${partnerCounter++}`;
  const newPartner: ReferralPartnerEntity = {
    ...input,
    id: `ref-${Date.now()}`,
    partnerCode: code,
    earnedPaise: 0,
    paidPaise: 0,
    balancePaise: 0,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  inMemoryPartners.unshift(newPartner);

  await recordAudit({
    action: "REFERRAL_PARTNER_CREATED",
    entityType: "REFERRAL",
    entityId: newPartner.id,
    metadata: { partnerCode: code, partnerName: input.partnerName },
  });

  return newPartner;
}

export async function recordReferralPayout(
  partnerId: string,
  amountPaise: number,
  paymentMode: "UPI" | "BANK_TRANSFER" | "CASH",
  referenceNote: string
): Promise<ReferralPartnerEntity | null> {
  const partner = inMemoryPartners.find((p) => p.id === partnerId);
  if (!partner) return null;

  partner.paidPaise += amountPaise;
  partner.balancePaise = Math.max(0, partner.earnedPaise - partner.paidPaise);
  if (partner.balancePaise === 0) {
    partner.status = "SETTLED";
  }

  await recordAudit({
    action: "REFERRAL_PAYOUT_RECORDED",
    entityType: "FINANCE",
    entityId: partnerId,
    metadata: { amountPaise, paymentMode, referenceNote },
  });

  return partner;
}
