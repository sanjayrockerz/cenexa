import { z } from "zod";
import { EmiPlanEntity, EmiInstalmentEntity, rupeesToPaise } from "@/types/admin";
import { INITIAL_EMI_PLANS, INITIAL_CUSTOMERS } from "./master-data-fixtures";
import { getInvoices } from "./invoices";
import { recordAudit } from "./audit";

const inMemoryEmiPlans: EmiPlanEntity[] = [...INITIAL_EMI_PLANS];
let nextEmiCode = 2;

export const createEmiPlanSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalPrincipalPaise: z.number().int().min(1, "Principal must be positive"),
  downPaymentPaise: z.number().int().min(0).default(0),
  chargeType: z.enum(["FLAT_RUPEE", "PERCENTAGE"]).default("PERCENTAGE"),
  chargeValue: z.number().min(0).default(0),
  durationMonths: z.number().int().min(1).max(36),
  startDate: z.string().min(1, "Start date is required"),
});

export type CreateEmiPlanInput = z.infer<typeof createEmiPlanSchema>;

export async function getEmiPlans(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<EmiPlanEntity[]> {
  let list = [...inMemoryEmiPlans];
  if (division && division !== "COMBINED") {
    list = list.filter((e) => e.businessDivision === division);
  }
  return list;
}

export async function createEmiPlan(input: CreateEmiPlanInput, actorEmail = "admin@cenexa.com"): Promise<EmiPlanEntity> {
  const validated = createEmiPlanSchema.parse(input);

  const financedPrincipal = Math.max(0, validated.totalPrincipalPaise - validated.downPaymentPaise);

  let chargePaise = 0;
  if (validated.chargeType === "FLAT_RUPEE") {
    chargePaise = rupeesToPaise(validated.chargeValue);
  } else if (validated.chargeType === "PERCENTAGE") {
    chargePaise = Math.round((financedPrincipal * validated.chargeValue) / 100);
  }

  const totalPayablePaise = financedPrincipal + chargePaise;
  const monthlyInstalmentPaise = Math.round(totalPayablePaise / validated.durationMonths);

  const emiCode = `EMI-${String(nextEmiCode++).padStart(4, "0")}`;
  const customer = INITIAL_CUSTOMERS.find((c) => c.id === validated.customerId);

  // Generate monthly instalments
  const instalments: EmiInstalmentEntity[] = [];
  const start = new Date(validated.startDate);

  for (let i = 1; i <= validated.durationMonths; i++) {
    const dueDate = new Date(start);
    dueDate.setMonth(start.getMonth() + i);
    instalments.push({
      id: `emi-inst-${Date.now()}-${i}`,
      instalmentNumber: i,
      dueDate: dueDate.toISOString().split("T")[0],
      amountPaise: monthlyInstalmentPaise,
      status: "PENDING",
    });
  }

  const newPlan: EmiPlanEntity = {
    id: `emi-${Date.now()}`,
    emiNumber: emiCode,
    customerId: validated.customerId,
    customerName: customer?.companyName || "Client Business",
    businessDivision: validated.businessDivision,
    totalPrincipalPaise: validated.totalPrincipalPaise,
    downPaymentPaise: validated.downPaymentPaise,
    chargeType: validated.chargeType,
    chargeValue: validated.chargeValue,
    chargePaise,
    totalPayablePaise,
    durationMonths: validated.durationMonths,
    monthlyInstalmentPaise,
    status: "ACTIVE",
    startDate: validated.startDate,
    instalments,
    createdAt: new Date().toISOString(),
  };

  inMemoryEmiPlans.unshift(newPlan);

  await recordAudit({
    action: "CREATE_EMI_PLAN",
    entityType: "EMI_PLAN",
    entityId: newPlan.id,
    metadata: {
      emiNumber: newPlan.emiNumber,
      totalPayablePaise: newPlan.totalPayablePaise,
      durationMonths: newPlan.durationMonths,
      customer: newPlan.customerName,
    },
  });

  return newPlan;
}

export interface CreditAgingReport {
  bucket0to30Paise: number;
  bucket31to60Paise: number;
  bucket61to90Paise: number;
  bucket90PlusPaise: number;
  totalCreditOutstandingPaise: number;
  invoicesCount: number;
}

export async function getCreditAgingReport(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<CreditAgingReport> {
  const invoices = await getInvoices({ division });
  const creditInvoices = invoices.filter((i) => i.balancePaise > 0);

  const now = new Date().getTime();
  let b0_30 = 0;
  let b31_60 = 0;
  let b61_90 = 0;
  let b90_plus = 0;

  for (const inv of creditInvoices) {
    const dueTime = new Date(inv.dueDate).getTime();
    const ageDays = Math.max(0, Math.floor((now - dueTime) / (1000 * 60 * 60 * 24)));

    if (ageDays <= 30) {
      b0_30 += inv.balancePaise;
    } else if (ageDays <= 60) {
      b31_60 += inv.balancePaise;
    } else if (ageDays <= 90) {
      b61_90 += inv.balancePaise;
    } else {
      b90_plus += inv.balancePaise;
    }
  }

  const total = b0_30 + b31_60 + b61_90 + b90_plus;

  return {
    bucket0to30Paise: b0_30,
    bucket31to60Paise: b31_60,
    bucket61to90Paise: b61_90,
    bucket90PlusPaise: b90_plus,
    totalCreditOutstandingPaise: total,
    invoicesCount: creditInvoices.length,
  };
}
