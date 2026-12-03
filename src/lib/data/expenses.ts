"use server";

import { z } from "zod";
import type { CompanyExpenseEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

const createExpenseSchema = z.object({
  category: z.enum([
    "RENT",
    "SOFTWARE",
    "OWN_ADS",
    "TRAVEL",
    "UTILITIES",
    "SALARIES",
    "TOOLS",
    "OTHER",
  ]),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT", "SHARED"]),
  vendorName: z.string().min(1, "Vendor or payee name is required"),
  amountPaise: z.number().int().positive("Amount must be positive"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  expenseDate: z.string().min(1),
  isRecurring: z.boolean().default(false),
  recurringFrequency: z.enum(["MONTHLY", "YEARLY"]).optional(),
  billUrl: z.string().optional(),
  notes: z.string().optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export async function getExpenses(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<CompanyExpenseEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("company_expenses")
    .select("*")
    .order("expense_date", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch expenses: ${error.message}`);

  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    expenseNumber: String(r.expense_number),
    category: String(r.category) as CompanyExpenseEntity["category"],
    businessDivision: String(r.business_division) as CompanyExpenseEntity["businessDivision"],
    vendorName: String(r.vendor_name),
    amountPaise: Number(r.amount_paise || 0),
    paymentMode: String(r.payment_mode) as CompanyExpenseEntity["paymentMode"],
    expenseDate: String(r.expense_date),
    isRecurring: Boolean(r.is_recurring),
    recurringFrequency: r.recurring_frequency
      ? (String(r.recurring_frequency) as CompanyExpenseEntity["recurringFrequency"])
      : undefined,
    billUrl: r.bill_url ? String(r.bill_url) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function createExpense(
  input: CreateExpenseInput
): Promise<CompanyExpenseEntity> {
  const parsed = createExpenseSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const expenseNumber = await generateNextCode(supabase, "company_expenses", "expense_number", "EXP-");

  const { data, error } = await supabase
    .from("company_expenses")
    .insert({
      expense_number: expenseNumber,
      category: parsed.category,
      business_division: parsed.businessDivision,
      vendor_name: parsed.vendorName,
      amount_paise: parsed.amountPaise,
      payment_mode: parsed.paymentMode,
      expense_date: parsed.expenseDate,
      is_recurring: parsed.isRecurring,
      recurring_frequency: parsed.recurringFrequency || null,
      bill_url: parsed.billUrl || null,
      notes: parsed.notes || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to record expense.");

  const id = String((data as { id: string }).id);
  await recordAudit({
    action: "RECORD_EXPENSE",
    entityType: "EXPENSE",
    entityId: id,
    metadata: { expenseNumber, amountPaise: parsed.amountPaise },
  });

  const all = await getExpenses();
  return all.find((e) => e.id === id)!;
}
