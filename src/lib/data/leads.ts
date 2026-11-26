import { LeadEntity, CustomerEntity } from "@/types/admin";
import { INITIAL_LEADS, INITIAL_CUSTOMERS } from "./master-data-fixtures";
import { recordAudit } from "./audit";

// In-memory fallback cache
const inMemoryLeads: LeadEntity[] = [...INITIAL_LEADS];
let leadCounter = 1005;

export async function getLeads(
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" = "COMBINED"
): Promise<LeadEntity[]> {
  if (division === "COMBINED") {
    return inMemoryLeads;
  }
  return inMemoryLeads.filter((l) => l.businessDivision === division);
}

export async function createLead(
  input: Omit<LeadEntity, "id" | "leadCode" | "createdAt">
): Promise<LeadEntity> {
  const code = `LEAD-${leadCounter++}`;
  const newLead: LeadEntity = {
    ...input,
    id: `lead-${Date.now()}`,
    leadCode: code,
    createdAt: new Date().toISOString(),
  };

  inMemoryLeads.unshift(newLead);

  await recordAudit({
    action: "LEAD_CREATED",
    entityType: "LEAD",
    entityId: newLead.id,
    metadata: { leadCode: code, company: input.company, stage: input.stage },
  });

  return newLead;
}

export async function updateLeadStage(
  leadId: string,
  newStage: LeadEntity["stage"]
): Promise<LeadEntity | null> {
  const lead = inMemoryLeads.find((l) => l.id === leadId);
  if (!lead) return null;

  lead.stage = newStage;

  await recordAudit({
    action: "LEAD_STAGE_UPDATED",
    entityType: "LEAD",
    entityId: leadId,
    metadata: { newStage },
  });

  return lead;
}

export async function convertLeadToCustomer(leadId: string): Promise<CustomerEntity | null> {
  const lead = inMemoryLeads.find((l) => l.id === leadId);
  if (!lead) return null;

  // Generate Customer Code
  const customerCount = INITIAL_CUSTOMERS.length + 1;
  const cusCode = `CUS-${String(customerCount).padStart(4, "0")}`;

  const newCustomer: CustomerEntity = {
    id: `cus-${Date.now()}`,
    code: cusCode,
    customerCode: cusCode,
    companyName: lead.company,
    contactPerson: lead.name,
    email: lead.email || `${lead.name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
    phone: lead.phone,
    billingAddress: "Billing Address Pending Verification",
    businessDivisions: [lead.businessDivision],
    businessDivision: lead.businessDivision,
    status: "ACTIVE",
    notes: `Converted from Lead ${lead.leadCode}. Original notes: ${lead.remarks}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  INITIAL_CUSTOMERS.push(newCustomer);
  lead.stage = "WON";
  lead.convertedCustomerId = newCustomer.id;

  await recordAudit({
    action: "CUSTOMER_CONVERTED_FROM_LEAD",
    entityType: "CUSTOMER",
    entityId: newCustomer.id,
    metadata: { leadCode: lead.leadCode, customerCode: cusCode },
  });

  return newCustomer;
}
