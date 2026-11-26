import { z } from "zod";
import { CustomerEntity } from "@/types/admin";
import { INITIAL_CUSTOMERS } from "./master-data-fixtures";
import { recordAudit } from "./audit";
import { getSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";

export const customerSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters."),
  contactPerson: z.string().min(2, "Contact person name is required."),
  phone: z.string().min(8, "Valid phone number is required."),
  email: z.string().email("Valid email address is required."),
  billingAddress: z.string().min(5, "Billing address is required."),
  gstin: z.string().optional().or(z.literal("")),
  businessDivisions: z.array(z.enum(["WEB_DEV", "DIGITAL_MKT"])).min(1, "Select at least one business division."),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).default("ACTIVE"),
  notes: z.string().optional(),
});

export type CustomerInput = z.infer<typeof customerSchema>;

// In-memory store initialized with realistic master data fixtures
const customersStore: CustomerEntity[] = [...INITIAL_CUSTOMERS];
let customerSeq = 6;

function generateNextCustomerCode(): string {
  const code = `CUS-${customerSeq.toString().padStart(4, "0")}`;
  customerSeq++;
  return code;
}

export async function getCustomers(options?: {
  query?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  status?: "ALL" | "ACTIVE" | "INACTIVE" | "ARCHIVED";
  page?: number;
  limit?: number;
  sortField?: keyof CustomerEntity;
  sortOrder?: "asc" | "desc";
}): Promise<{ customers: CustomerEntity[]; total: number; page: number; totalPages: number }> {
  const query = options?.query?.toLowerCase().trim() || "";
  const division = options?.division || "COMBINED";
  const statusFilter = options?.status || "ALL";
  const page = options?.page || 1;
  const limit = options?.limit || 10;
  const sortField = options?.sortField || "createdAt";
  const sortOrder = options?.sortOrder || "desc";

  // Check Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        let req = supabase.from("customers").select("*", { count: "exact" });

        if (statusFilter !== "ALL") {
          req = req.eq("status", statusFilter);
        }
        if (division !== "COMBINED") {
          req = req.contains("businessDivisions", [division]);
        }
        if (query) {
          req = req.or(`company_name.ilike.%${query}%,contact_person.ilike.%${query}%,email.ilike.%${query}%,code.ilike.%${query}%`);
        }

        const { data, count, error } = await req;
        if (!error && data) {
          const total = count || data.length;
          return {
            customers: data as unknown as CustomerEntity[],
            total,
            page,
            totalPages: Math.ceil(total / limit) || 1,
          };
        }
      }
    } catch {
      // Fall through to memory store if database is offline
    }
  }

  // Memory store filtering
  const result = customersStore.filter((c) => {
    const matchesQuery =
      !query ||
      c.companyName.toLowerCase().includes(query) ||
      c.contactPerson.toLowerCase().includes(query) ||
      c.code.toLowerCase().includes(query) ||
      c.email.toLowerCase().includes(query) ||
      c.phone.includes(query);

    const matchesDivision =
      division === "COMBINED" || c.businessDivisions.includes(division);

    const matchesStatus =
      statusFilter === "ALL" ? c.status !== "ARCHIVED" : c.status === statusFilter;

    return matchesQuery && matchesDivision && matchesStatus;
  });

  // Sorting
  result.sort((a, b) => {
    const valA = a[sortField] || "";
    const valB = b[sortField] || "";
    const comp = String(valA).localeCompare(String(valB));
    return sortOrder === "asc" ? comp : -comp;
  });

  const total = result.length;
  const start = (page - 1) * limit;
  const paginated = result.slice(start, start + limit);

  return {
    customers: paginated,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getCustomerById(id: string): Promise<CustomerEntity | null> {
  const customer = customersStore.find((c) => c.id === id || c.code === id);
  return customer || null;
}

export async function checkCustomerDuplicate(companyName: string, email: string, excludeId?: string): Promise<{ isDuplicate: boolean; reason?: string }> {
  const nameMatch = customersStore.find(
    (c) => c.companyName.toLowerCase() === companyName.toLowerCase().trim() && c.id !== excludeId
  );
  if (nameMatch) {
    return { isDuplicate: true, reason: `Company name "${companyName}" is already registered (${nameMatch.code}).` };
  }

  const emailMatch = customersStore.find(
    (c) => c.email.toLowerCase() === email.toLowerCase().trim() && c.id !== excludeId
  );
  if (emailMatch) {
    return { isDuplicate: true, reason: `Email "${email}" is already associated with ${emailMatch.companyName}.` };
  }

  return { isDuplicate: false };
}

export async function createCustomer(input: CustomerInput): Promise<{ success: boolean; customer?: CustomerEntity; error?: string; warning?: string }> {
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const dup = await checkCustomerDuplicate(input.companyName, input.email);
  if (dup.isDuplicate) {
    return { success: false, error: dup.reason };
  }

  const newCustomer: CustomerEntity = {
    id: `cus-${Date.now().toString(36)}`,
    code: generateNextCustomerCode(),
    companyName: input.companyName.trim(),
    contactPerson: input.contactPerson.trim(),
    phone: input.phone.trim(),
    email: input.email.toLowerCase().trim(),
    billingAddress: input.billingAddress.trim(),
    gstin: input.gstin?.trim() || undefined,
    businessDivisions: input.businessDivisions,
    status: input.status,
    notes: input.notes?.trim() || undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  customersStore.unshift(newCustomer);

  await recordAudit({
    action: "CUSTOMER_CREATED",
    entityType: "CUSTOMER",
    entityId: newCustomer.id,
    metadata: { code: newCustomer.code, company: newCustomer.companyName },
  });

  return { success: true, customer: newCustomer };
}

export async function updateCustomer(id: string, input: Partial<CustomerInput>): Promise<{ success: boolean; customer?: CustomerEntity; error?: string }> {
  const idx = customersStore.findIndex((c) => c.id === id);
  if (idx === -1) {
    return { success: false, error: "Customer not found." };
  }

  if (input.companyName || input.email) {
    const dup = await checkCustomerDuplicate(
      input.companyName || customersStore[idx].companyName,
      input.email || customersStore[idx].email,
      id
    );
    if (dup.isDuplicate) {
      return { success: false, error: dup.reason };
    }
  }

  const existing = customersStore[idx];
  const updated: CustomerEntity = {
    ...existing,
    ...input,
    updatedAt: new Date().toISOString(),
  };

  customersStore[idx] = updated;

  await recordAudit({
    action: "CUSTOMER_UPDATED",
    entityType: "CUSTOMER",
    entityId: id,
    metadata: { code: updated.code, changes: Object.keys(input) },
  });

  return { success: true, customer: updated };
}

export async function archiveCustomer(id: string): Promise<{ success: boolean; error?: string }> {
  return updateCustomer(id, { status: "ARCHIVED" });
}

export async function restoreCustomer(id: string): Promise<{ success: boolean; error?: string }> {
  return updateCustomer(id, { status: "ACTIVE" });
}

