import { InquiryEntity, CustomerEntity, LeadEntity } from "@/types/admin";
import { INITIAL_INQUIRIES } from "./master-data-fixtures";
import { createLead } from "./leads";
import { createCustomer } from "./customers";

const inMemoryInquiries: InquiryEntity[] = [...INITIAL_INQUIRIES];

export async function getInquiries(): Promise<InquiryEntity[]> {
  return inMemoryInquiries;
}

export async function convertInquiryToLead(inquiryId: string): Promise<LeadEntity | null> {
  const inq = inMemoryInquiries.find((i) => i.id === inquiryId);
  if (!inq) return null;

  const lead = await createLead({
    name: inq.name,
    company: inq.businessName || inq.name,
    phone: inq.phone,
    email: inq.email,
    source: "WEBSITE",
    businessDivision: inq.services.some((s: string) => s.toLowerCase().includes("web"))
      ? "WEB_DEV"
      : "DIGITAL_MKT",
    stage: "NEW",
    estimatedValuePaise: 5000000, // ₹50,000 baseline
    nextFollowUpDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    remarks: `Intake from website form. Client message: ${inq.message}`,
  });

  inq.status = "CONVERTED_LEAD";
  return lead;
}

export async function convertInquiryToCustomer(inquiryId: string): Promise<CustomerEntity | null> {
  const inq = inMemoryInquiries.find((i) => i.id === inquiryId);
  if (!inq) return null;

  const result = await createCustomer({
    companyName: inq.businessName || `${inq.name} Business`,
    contactPerson: inq.name,
    email: inq.email,
    phone: inq.phone,
    billingAddress: inq.country ? `Client based in ${inq.country}` : "Address Pending Verification",
    businessDivisions: [
      inq.services.some((s: string) => s.toLowerCase().includes("web"))
        ? "WEB_DEV"
        : "DIGITAL_MKT",
    ],
    status: "ACTIVE",
    notes: `Website intake convert. Services: ${inq.services.join(", ")}. Message: ${inq.message}`,
  });

  const customer = result.customer || null;
  if (!customer) return null;

  inq.status = "CONVERTED_CUSTOMER";
  return customer;
}
