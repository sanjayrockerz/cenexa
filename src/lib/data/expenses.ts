import { z } from "zod";
import { CompanyExpenseEntity } from "@/types/admin";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

export const createExpenseSchema = z.object({
  category: z.enum(["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"]),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT", "SHARED"]),
  vendorName: z.string().min(2, "Vendor name is required"),
  amountPaise: z.number().int().min(1, "Amount must be positive"),
  paymentMode: z.enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"]),
  expenseDate: z.string().min(1, "Date is required"),
  isRecurring: z.boolean().default(false),
  recurringFrequency: z.enum(["MONTHLY", "YEARLY"]).optional(),
  billUrl: z.string().optional(),
  notes: z.string().optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export async function getExpenses(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<CompanyExpenseEntity[]> {
  const db = getDb();
  let list = [...db.expenses];
  if (division && division !== "COMBINED") {
    list = list.filter((e) => e.businessDivision === division || e.businessDivision === "SHARED");
  }
  return list;
}

export async function createExpense(input: CreateExpenseInput, actorEmail = "admin@cenexa.com"): Promise<CompanyExpenseEntity> {
  const validated = createExpenseSchema.parse(input);
  const db = getDb();

  const expCode = `EXP-${String(db.meta.expenseSeq++).padStart(4, "0")}`;

  const newExpense: CompanyExpenseEntity = {
    id: `exp-${Date.now()}`,
    expenseNumber: expCode,
    category: validated.category,
    businessDivision: validated.businessDivision,
    vendorName: validated.vendorName,
    amountPaise: validated.amountPaise,
    paymentMode: validated.paymentMode,
    expenseDate: validated.expenseDate,
    isRecurring: validated.isRecurring,
    recurringFrequency: validated.recurringFrequency,
    billUrl: validated.billUrl,
    notes: validated.notes,
    createdAt: new Date().toISOString(),
  };

  db.expenses.unshift(newExpense);
  saveDb(db);

  await recordAudit({
    action: "CREATE_EXPENSE",
    entityType: "EXPENSE",
    entityId: newExpense.id,
    metadata: {
      expenseNumber: newExpense.expenseNumber,
      category: newExpense.category,
      amountPaise: newExpense.amountPaise,
      vendor: newExpense.vendorName,
    },
  });

  return newExpense;
}
