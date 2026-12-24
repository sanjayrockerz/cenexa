"use server";

import { z } from "zod";
import type { CompanyExpenseEntity } from "@/types/admin";
import { requireAdminSession, requireAdminRpcSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";
import { summarizeExpenses } from "@/lib/admin-controls/expense-summary";

export interface ExtendedExpenseEntity extends CompanyExpenseEntity {
  customerId?: string;
  customerName?: string;
  projectId?: string;
  projectName?: string;
  referenceNumber?: string;
  paymentStatus: "INCURRED_UNPAID" | "PART_PAID" | "PAID" | "REVERSED";
  paidPaise: number;
  sharedWebDevPercent: number;
  sharedDigitalMktPercent: number;
  receiptPath?: string;
  reversedExpenseId?: string;
}

const createExpenseSchema = z
  .object({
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
    paymentMode: z.enum(["CASH", "BANK_TRANSFER"]),
    paymentStatus: z.enum(["INCURRED_UNPAID", "PART_PAID", "PAID"]).default("PAID"),
    paidPaise: z.number().int().nonnegative().optional(),
    expenseDate: z.string().min(1),
    isRecurring: z.boolean().default(false),
    recurringFrequency: z.enum(["MONTHLY", "YEARLY"]).optional(),
    customerId: z.string().optional(),
    projectId: z.string().optional(),
    referenceNumber: z.string().optional(),
    sharedWebDevPercent: z.number().min(0).max(100).default(50),
    sharedDigitalMktPercent: z.number().min(0).max(100).default(50),
    receiptPath: z.string().optional(),
    billUrl: z.string().optional(),
    notes: z.string().optional(),
    idempotencyKey: z.string().optional(),
  })
  .refine(
    (v) =>
      v.businessDivision !== "SHARED" ||
      Math.abs(v.sharedWebDevPercent + v.sharedDigitalMktPercent - 100) < 0.01,
    { message: "Shared expense division percentages must sum to 100%." }
  );

export type CreateExpenseInput = z.input<typeof createExpenseSchema>;

export async function editExpense(expenseId: string, input: CreateExpenseInput, reason: string): Promise<void> {
  const id = z.string().uuid().parse(expenseId);
  const parsed = createExpenseSchema.parse(input);
  const correctionReason = z.string().trim().min(12).max(500).parse(reason);
  const { rpcSupabase } = await requireAdminRpcSession();
  const { error } = await rpcSupabase.rpc("edit_expense_atomic", {
    p_expense_id: id,
    p_patch: {
      category: parsed.category, business_division: parsed.businessDivision,
      vendor_name: parsed.vendorName, amount_paise: parsed.amountPaise,
      payment_mode: parsed.paymentMode, payment_status: parsed.paymentStatus,
      expense_date: parsed.expenseDate, customer_id: parsed.customerId || null,
      project_id: parsed.projectId || null, reference_number: parsed.referenceNumber || null,
      shared_web_dev_percent: parsed.sharedWebDevPercent,
      shared_digital_mkt_percent: parsed.sharedDigitalMktPercent,
      receipt_path: parsed.receiptPath || null, notes: parsed.notes || null,
    },
    p_reason: correctionReason,
  } as never);
  if (error) throw new Error(error.message);
}

const expenseListSchema = z.object({
  division: z.enum(["COMBINED", "WEB_DEV", "DIGITAL_MKT"]).optional(),
  customerId: z.string().uuid().optional(),
  status: z.enum(["ALL", "PAID", "INCURRED_UNPAID", "PART_PAID", "REVERSED"]).optional(),
  category: z.enum(["ALL", "RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"]).optional(),
  query: z.string().max(200).optional(), dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type ExpenseListOptions = z.infer<typeof expenseListSchema>;

export async function getExpensePage(input: ExpenseListOptions = {}): Promise<{ expenses: ExtendedExpenseEntity[]; total: number; totalPages: number }> {
  const options = expenseListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1;
  const limit = options.limit || 20;
  const rawSearch = (options.query || "").trim();
  const search = rawSearch.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (rawSearch && !search) return { expenses: [], total: 0, totalPages: 1 };
  let matchingCustomers: string[] = [];
  let matchingProjects: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [customers, projects] = await Promise.all([
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("projects").select("id").or(`name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
    ]);
    if (customers.error || projects.error) throw new Error("Could not search related expense records.");
    if ((customers.data?.length || 0) > 200 || (projects.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    matchingCustomers = (customers.data || []).map((row) => String(row.id));
    matchingProjects = (projects.data || []).map((row) => String(row.id));
    if (matchingCustomers.length) {
      const linked = await supabase.from("projects").select("id").in("customer_id", matchingCustomers).limit(201);
      if (linked.error) throw new Error("Could not search customer project expenses.");
      if ((linked.data?.length || 0) > 200) throw new Error("Search matches too many related projects. Enter a more specific term.");
      matchingProjects = [...new Set([...matchingProjects, ...(linked.data || []).map((row) => String(row.id))])];
    }
  }
  let query = supabase.from("company_expenses").select("*", { count: "exact" })
    .order("expense_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.division && options.division !== "COMBINED") query = query.in("business_division", [options.division, "SHARED"]);
  if (options.customerId) {
    const customerProjects = await supabase.from("projects").select("id").eq("customer_id", options.customerId).limit(201);
    if (customerProjects.error) throw new Error("Could not load customer projects for expense filtering.");
    if ((customerProjects.data?.length || 0) > 200) throw new Error("Customer has too many projects to filter safely. Narrow the request.");
    const ids = (customerProjects.data || []).map((row) => String(row.id));
    query = ids.length ? query.or(`customer_id.eq.${options.customerId},project_id.in.(${ids.join(",")})`) : query.eq("customer_id", options.customerId);
  }
  if (options.status && options.status !== "ALL") query = query.eq("payment_status", options.status);
  if (options.category && options.category !== "ALL") query = query.eq("category", options.category);
  if (options.dateFrom) query = query.gte("expense_date", options.dateFrom);
  if (options.dateTo) query = query.lte("expense_date", options.dateTo);
  if (search) {
    const clauses = [`expense_number.ilike.%${search}%`, `vendor_name.ilike.%${search}%`, `reference_number.ilike.%${search}%`, `notes.ilike.%${search}%`, `category.ilike.%${search}%`];
    if (matchingCustomers.length) clauses.push(`customer_id.in.(${matchingCustomers.join(",")})`);
    if (matchingProjects.length) clauses.push(`project_id.in.(${matchingProjects.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch expenses: ${error.message}`);
  const total = count ?? 0;
  return { expenses: await mapExpenseRows(supabase, (data || []) as Record<string, unknown>[]), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getExpensesForExport(input: ExpenseListOptions = {}): Promise<ExtendedExpenseEntity[]> {
  const first = await getExpensePage({ ...input, page: 1, limit: 200 });
  const rows = [...first.expenses];
  for (let page = 2; page <= first.totalPages; page += 1) rows.push(...(await getExpensePage({ ...input, page, limit: 200 })).expenses);
  return rows;
}

export async function getExpenseSummary(input: Omit<ExpenseListOptions, "page" | "limit"> = {}): Promise<{ incurredPaise: number; paidPaise: number; payablePaise: number }> {
  const rows = await getExpensesForExport(input);
  return summarizeExpenses(rows, input.division || "COMBINED");
}

export async function getExpenses(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  customerId?: string,
  projectIds?: string[]
): Promise<ExtendedExpenseEntity[]> {
  const { supabase } = await requireAdminSession();

  if (customerId && !z.string().uuid().safeParse(customerId).success) {
    throw new Error("Invalid customer ID for expense history.");
  }

  let associatedProjectIds = projectIds;
  if (customerId && !associatedProjectIds) {
    const { data: projects, error: projectError } = await supabase
      .from("projects")
      .select("id")
      .eq("customer_id", customerId);
    if (projectError) throw new Error(`Failed to load customer projects for expense history: ${projectError.message}`);
    associatedProjectIds = (projects || []).map((project) => String(project.id));
  }

  let query = supabase
    .from("company_expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.in("business_division", [division, "SHARED"]);
  }
  if (customerId && associatedProjectIds?.length) {
    query = query.or(`customer_id.eq.${customerId},project_id.in.(${associatedProjectIds.join(",")})`);
  } else if (customerId) {
    query = query.eq("customer_id", customerId);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch expenses: ${error.message}`);

  return mapExpenseRows(supabase, (data || []) as Record<string, unknown>[]);
}

async function mapExpenseRows(supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"], expenseRows: Record<string, unknown>[]): Promise<ExtendedExpenseEntity[]> {
  const customerIds = [...new Set(expenseRows.map((row) => row.customer_id ? String(row.customer_id) : "").filter(Boolean))];
  const linkedProjectIds = [...new Set(expenseRows.map((row) => row.project_id ? String(row.project_id) : "").filter(Boolean))];
  const [{ data: cusRows, error: customerError }, { data: prjRows, error: projectError }] = await Promise.all([
    customerIds.length ? supabase.from("customers").select("id, company_name").in("id", customerIds) : Promise.resolve({ data: [], error: null }),
    linkedProjectIds.length ? supabase.from("projects").select("id, name").in("id", linkedProjectIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (customerError || projectError) throw new Error("Failed to load expense customer or project details.");

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );
  const prjMap = new Map<string, string>(
    ((prjRows || []) as { id: string; name: string }[]).map((p) => [p.id, p.name])
  );

  return expenseRows.map((r) => ({
    id: String(r.id),
    expenseNumber: String(r.expense_number),
    category: String(r.category) as CompanyExpenseEntity["category"],
    businessDivision: String(r.business_division) as CompanyExpenseEntity["businessDivision"],
    vendorName: String(r.vendor_name),
    amountPaise: Number(r.amount_paise || 0),
    paymentMode: String(r.payment_mode) as CompanyExpenseEntity["paymentMode"],
    paymentStatus: String(r.payment_status || "PAID") as ExtendedExpenseEntity["paymentStatus"],
    paidPaise:
      r.paid_paise !== null && r.paid_paise !== undefined
        ? Number(r.paid_paise)
        : Number(r.amount_paise || 0),
    expenseDate: String(r.expense_date),
    isRecurring: Boolean(r.is_recurring),
    recurringFrequency: r.recurring_frequency
      ? (String(r.recurring_frequency) as CompanyExpenseEntity["recurringFrequency"])
      : undefined,
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: r.customer_id ? cusMap.get(String(r.customer_id)) : undefined,
    projectId: r.project_id ? String(r.project_id) : undefined,
    projectName: r.project_id ? prjMap.get(String(r.project_id)) : undefined,
    referenceNumber: r.reference_number ? String(r.reference_number) : undefined,
    sharedWebDevPercent: Number(r.shared_web_dev_percent ?? 50),
    sharedDigitalMktPercent: Number(r.shared_digital_mkt_percent ?? 50),
    receiptPath: r.receipt_path ? String(r.receipt_path) : undefined,
    billUrl: r.bill_url ? String(r.bill_url) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    reversedExpenseId: r.reversed_expense_id ? String(r.reversed_expense_id) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function createExpense(
  input: CreateExpenseInput
): Promise<ExtendedExpenseEntity> {
  const parsed = createExpenseSchema.parse(input);
  const { supabase } = await requireAdminSession();
  let expenseCustomerId = parsed.customerId || null;
  if (parsed.projectId) {
    const { data: project, error: projectError } = await supabase.from("projects").select("customer_id").eq("id", parsed.projectId).maybeSingle();
    if (projectError || !project) throw new Error("Selected project was not found.");
    if (expenseCustomerId && expenseCustomerId !== project.customer_id) throw new Error("Selected project does not belong to the customer.");
    expenseCustomerId = String(project.customer_id);
  }

  if (parsed.idempotencyKey) {
    const { data: existing } = await supabase
      .from("company_expenses")
      .select("id")
      .eq("idempotency_key", parsed.idempotencyKey)
      .maybeSingle();
    if (existing) {
      const all = await getExpenses();
      const replay = all.find((e) => e.id === String((existing as { id: string }).id));
      if (replay) return replay;
      throw new Error("This expense request was already saved, but its record could not be reloaded. Refresh the expense list before retrying.");
    }
  }

  const paidPaise =
    parsed.paymentStatus === "PAID"
      ? parsed.amountPaise
      : parsed.paymentStatus === "INCURRED_UNPAID"
      ? 0
      : Math.min(parsed.paidPaise || 0, parsed.amountPaise);

  const expenseNumber = await generateNextCode(supabase, "company_expenses", "expense_number", "EXP-");

  const { data, error } = await supabase
    .from("company_expenses")
    .insert({
      expense_number: expenseNumber,
      category: parsed.category,
      business_division: parsed.businessDivision,
      vendor_name: parsed.vendorName.trim(),
      amount_paise: parsed.amountPaise,
      payment_mode: parsed.paymentMode,
      payment_status: parsed.paymentStatus,
      paid_paise: paidPaise,
      expense_date: parsed.expenseDate,
      is_recurring: parsed.isRecurring,
      recurring_frequency: parsed.recurringFrequency || null,
      customer_id: expenseCustomerId,
      project_id: parsed.projectId || null,
      reference_number: parsed.referenceNumber?.trim() || null,
      shared_web_dev_percent: parsed.businessDivision === "SHARED" ? parsed.sharedWebDevPercent : 0,
      shared_digital_mkt_percent:
        parsed.businessDivision === "SHARED" ? parsed.sharedDigitalMktPercent : 0,
      receipt_path: parsed.receiptPath || null,
      bill_url: parsed.billUrl || null,
      notes: parsed.notes?.trim() || null,
      idempotency_key: parsed.idempotencyKey || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505" && parsed.idempotencyKey) {
      const { data: replayRow } = await supabase
        .from("company_expenses")
        .select("id")
        .eq("idempotency_key", parsed.idempotencyKey)
        .maybeSingle();
      const all = replayRow ? await getExpenses() : [];
      const replay = all.find((expense) => expense.id === String((replayRow as { id: string }).id));
      if (replay) return replay;
    }
    throw new Error(error?.message || "Failed to record expense.");
  }

  const id = String((data as { id: string }).id);
  if (parsed.isRecurring && parsed.recurringFrequency) {
    const startDt = new Date(parsed.expenseDate);
    const anchorDay = Number.isNaN(startDt.getTime()) ? 1 : startDt.getUTCDate();
    const { data: nextDt } = await (supabase as unknown as {
      rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: string | null }>;
    }).rpc("advance_billing_date", {
      p_date: parsed.expenseDate,
      p_frequency: parsed.recurringFrequency,
      p_anchor_day: anchorDay,
    });
    await supabase.from("recurring_expense_schedules").insert({
      expense_template_id: id,
      category: parsed.category,
      vendor_name: parsed.vendorName.trim(),
      business_division: parsed.businessDivision,
      amount_paise: parsed.amountPaise,
      payment_mode: parsed.paymentMode,
      description: parsed.notes?.trim() || null,
      frequency: parsed.recurringFrequency,
      anchor_day: anchorDay,
      start_date: parsed.expenseDate,
      next_occurrence_date: nextDt || parsed.expenseDate,
      status: "ACTIVE",
    } as never);
  }
  await recordAudit({
    action: "RECORD_EXPENSE",
    entityType: "EXPENSE",
    entityId: id,
    metadata: {
      expenseNumber,
      amountPaise: parsed.amountPaise,
      businessDivision: parsed.businessDivision,
      customerId: parsed.customerId,
      projectId: parsed.projectId,
    },
  });

  const all = await getExpenses();
  return all.find((e) => e.id === id)!;
}

export async function settleExpensePayment(
  expenseId: string,
  payAmountPaise: number,
  paymentMode: CompanyExpenseEntity["paymentMode"],
  referenceNumber?: string
): Promise<ExtendedExpenseEntity | null> {
  const { supabase } = await requireAdminSession();
  const list = await getExpenses();
  const exp = list.find((e) => e.id === expenseId);
  if (!exp) return null;
  if (exp.paymentStatus === "REVERSED") {
    throw new Error("Cannot record payment for a reversed expense.");
  }

  const remaining = Math.max(0, exp.amountPaise - exp.paidPaise);
  if (payAmountPaise <= 0 || payAmountPaise > remaining) {
    throw new Error(`Invalid payment amount: remaining payable is ${remaining} paise.`);
  }

  const newPaid = exp.paidPaise + payAmountPaise;
  const newStatus = newPaid >= exp.amountPaise ? "PAID" : "PART_PAID";

  const { error } = await supabase
    .from("company_expenses")
    .update({
      paid_paise: newPaid,
      payment_status: newStatus,
      payment_mode: paymentMode,
      reference_number: referenceNumber || exp.referenceNumber || null,
    } as never)
    .eq("id", expenseId);

  if (error) throw new Error(error.message);

  await recordAudit({
    action: "SETTLE_EXPENSE_PAYMENT",
    entityType: "EXPENSE",
    entityId: expenseId,
    metadata: { payAmountPaise, newPaid, newStatus },
  });

  const updated = await getExpenses();
  return updated.find((e) => e.id === expenseId) || null;
}

export async function reverseExpense(
  expenseId: string,
  reason: string
): Promise<ExtendedExpenseEntity | null> {
  const { rpcSupabase } = await requireAdminRpcSession();
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 12 || normalizedReason.length > 500) {
    throw new Error("Provide a correction reason between 12 and 500 characters.");
  }
  const { error } = await rpcSupabase.rpc("cancel_expense_atomic", { p_expense_id: expenseId, p_reason: normalizedReason } as never);
  if (error) throw new Error(error.message);
  const updated = await getExpenses();
  return updated.find((e) => e.id === expenseId) || null;
}

export interface RecurringExpenseScheduleEntity {
  id: string;
  category: string;
  vendorName?: string;
  businessDivision: string;
  amountPaise: number;
  paymentMode: string;
  description?: string;
  frequency: "MONTHLY" | "YEARLY";
  anchorDay: number;
  startDate: string;
  endDate?: string;
  nextOccurrenceDate: string;
  status: "ACTIVE" | "PAUSED" | "CANCELLED";
  lastRunAt?: string;
}

export async function getRecurringExpenseSchedules(): Promise<{
  schedules: RecurringExpenseScheduleEntity[];
  runs: Record<string, unknown>[];
}> {
  const { supabase } = await requireAdminSession();
  const [{ data: schedRows, error }, { data: runRows }] = await Promise.all([
    supabase.from("recurring_expense_schedules").select("*").order("next_occurrence_date"),
    supabase.from("recurring_expense_job_runs").select("*").order("created_at", { ascending: false }).limit(30),
  ]);
  if (error) throw new Error(error.message);
  return {
    schedules: ((schedRows || []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      vendorName: r.vendor_name ? String(r.vendor_name) : undefined,
      businessDivision: String(r.business_division),
      amountPaise: Number(r.amount_paise || 0),
      paymentMode: String(r.payment_mode),
      description: r.description ? String(r.description) : undefined,
      frequency: String(r.frequency) as "MONTHLY" | "YEARLY",
      anchorDay: Number(r.anchor_day || 1),
      startDate: String(r.start_date),
      endDate: r.end_date ? String(r.end_date) : undefined,
      nextOccurrenceDate: String(r.next_occurrence_date),
      status: String(r.status) as "ACTIVE" | "PAUSED" | "CANCELLED",
      lastRunAt: r.last_run_at ? String(r.last_run_at) : undefined,
    })),
    runs: (runRows || []) as Record<string, unknown>[],
  };
}

export async function updateRecurringExpenseScheduleStatus(
  id: string,
  status: "ACTIVE" | "PAUSED" | "CANCELLED"
): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("recurring_expense_schedules")
    .update({ status, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function runDueRecurringExpensesNow(): Promise<number> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await (supabase as unknown as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: number | null; error: { message: string } | null }>;
  }).rpc("process_due_recurring_expenses", {
    p_now: new Date().toISOString().slice(0, 10),
    p_limit: 100,
  });
  if (error) throw new Error(error.message);
  return Number(data || 0);
}

export interface ExpenseBudgetRow {
  id: string;
  category: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT" | "SHARED" | "COMBINED";
  periodMonth: string;
  budgetPaise: number;
  actualPaise: number;
  remainingPaise: number;
  variancePaise: number;
  isOverBudget: boolean;
}

export async function getExpenseBudgets(options?: {
  periodMonth?: string;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT" | "SHARED" | "ALL";
}): Promise<ExpenseBudgetRow[]> {
  const { supabase } = await requireAdminSession();

  let bQuery = supabase
    .from("expense_budgets")
    .select("*")
    .order("period_month", { ascending: false })
    .order("category", { ascending: true });

  if (options?.periodMonth) {
    bQuery = bQuery.eq("period_month", options.periodMonth);
  }
  if (options?.division && options.division !== "ALL") {
    bQuery = bQuery.eq("business_division", options.division);
  }

  const [{ data: budgets, error }, expenses] = await Promise.all([
    bQuery,
    getExpenses("COMBINED"),
  ]);
  if (error) throw new Error(error.message);

  return ((budgets || []) as Record<string, unknown>[]).map((b) => {
    const category = String(b.category);
    const div = String(b.business_division) as ExpenseBudgetRow["businessDivision"];
    const periodMonth = String(b.period_month);
    const budgetPaise = Number(b.budget_paise || 0);

    const actualPaise = expenses
      .filter((e) => e.paymentStatus !== "REVERSED" && e.category === category && e.expenseDate.startsWith(periodMonth))
      .reduce((sum, e) => {
        if (div === "COMBINED") return sum + e.amountPaise;
        if (div === "SHARED") return sum + (e.businessDivision === "SHARED" ? e.amountPaise : 0);
        if (e.businessDivision === div) return sum + e.amountPaise;
        if (e.businessDivision === "SHARED") {
          const pct = div === "WEB_DEV" ? e.sharedWebDevPercent : e.sharedDigitalMktPercent;
          return sum + Math.round((e.amountPaise * pct) / 100);
        }
        return sum;
      }, 0);

    const variancePaise = budgetPaise - actualPaise;
    return {
      id: String(b.id),
      category,
      businessDivision: div,
      periodMonth,
      budgetPaise,
      actualPaise,
      remainingPaise: Math.max(0, variancePaise),
      variancePaise,
      isOverBudget: actualPaise > budgetPaise,
    };
  });
}

export async function deleteExpenseBudget(id: string, reason: string): Promise<void> {
  const { supabase } = await requireAdminSession();
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 8 || normalizedReason.length > 500) throw new Error("Provide a removal reason between 8 and 500 characters.");
  const { data: previous, error: readError } = await supabase.from("expense_budgets").select("category, business_division, period_month, budget_paise").eq("id", id).maybeSingle();
  if (readError || !previous) throw new Error(readError?.message || "Expense budget not found.");
  const { error } = await supabase.from("expense_budgets").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await recordAudit({ action: "DELETE_EXPENSE_BUDGET", entityType: "EXPENSE", entityId: id, metadata: { reason: normalizedReason, previousState: previous, resultingState: "REMOVED" } });
}
