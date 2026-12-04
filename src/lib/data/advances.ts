"use server";

import { z } from "zod";
import type { AdvanceOrderEntity, AdvanceInstalmentEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";

const advanceInstalmentInputSchema = z.object({
  instalmentNumber: z.number().int().positive().optional(),
  label: z.string().optional(),
  amountPaise: z.number().int().positive(),
  dueDate: z.string().min(1),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).optional(),
  paidDate: z.string().optional(),
  paymentMode: z.string().optional(),
});

const createAdvanceOrderSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  invoiceId: z.string().optional(),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalOrderValuePaise: z.number().int().positive(),
  initialAdvancePaise: z.number().int().nonnegative().default(0),
  paymentMode: z
    .enum(["CASH", "CARD", "UPI_QR", "BANK_TRANSFER", "CHEQUE"])
    .default("BANK_TRANSFER"),
  instalments: z.array(advanceInstalmentInputSchema).min(1),
  notes: z.string().optional(),
});

export type CreateAdvanceOrderInput = z.input<typeof createAdvanceOrderSchema>;

export async function getAdvanceOrders(
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"
): Promise<AdvanceOrderEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("advance_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (division && division !== "COMBINED") {
    query = query.eq("business_division", division);
  }

  const [{ data: rows, error }, { data: cusRows }, { data: instRows }] = await Promise.all([
    query,
    supabase.from("customers").select("id, company_name"),
    supabase.from("advance_instalments").select("*").order("due_date", { ascending: true }),
  ]);

  if (error) {
    throw new Error(`Failed to fetch advance orders: ${error.message}`);
  }

  const cusMap = new Map<string, string>(
    ((cusRows || []) as { id: string; company_name: string }[]).map((c) => [c.id, c.company_name])
  );

  const instMap = new Map<string, AdvanceInstalmentEntity[]>();
  for (const r of (instRows || []) as Record<string, unknown>[]) {
    const advId = String(r.advance_id);
    const arr = instMap.get(advId) || [];
    arr.push({
      id: String(r.id),
      advanceId: advId,
      instalmentNumber: arr.length + 1,
      amountPaise: Number(r.amount_paise || 0),
      dueDate: String(r.due_date),
      status: String(r.status) as AdvanceInstalmentEntity["status"],
      paidDate: r.paid_date ? String(r.paid_date) : undefined,
    });
    instMap.set(advId, arr);
  }

  return ((rows || []) as Record<string, unknown>[]).map((r) => {
    const id = String(r.id);
    const rawStatus = String(r.status || "OPEN");
    const mappedStatus: AdvanceOrderEntity["status"] =
      rawStatus === "SETTLED"
        ? "SETTLED"
        : rawStatus === "PARTIALLY_PAID" || rawStatus === "PARTLY_PAID"
        ? "PARTLY_PAID"
        : "OPEN";
    return {
      id,
      advanceNumber: String(r.advance_number),
      customerId: String(r.customer_id),
      customerName: cusMap.get(String(r.customer_id)) || "Unknown Customer",
      invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
      businessDivision: String(r.business_division) as AdvanceOrderEntity["businessDivision"],
      totalOrderValuePaise: Number(r.total_order_value_paise || 0),
      receivedPaise: Number(r.received_paise || 0),
      balancePaise: Number(r.balance_paise || 0),
      status: mappedStatus,
      nextDueDate: r.next_due_date ? String(r.next_due_date) : undefined,
      instalments: instMap.get(id) || [],
      notes: r.notes ? String(r.notes) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

export async function getAdvanceOrderById(id: string): Promise<AdvanceOrderEntity | null> {
  const list = await getAdvanceOrders();
  return list.find((a) => a.id === id) || null;
}

export async function createAdvanceOrder(
  input: CreateAdvanceOrderInput
): Promise<AdvanceOrderEntity> {
  const parsed = createAdvanceOrderSchema.parse(input);
  const { supabase } = await requireAdminSession();

  const advanceNumber = await generateNextCode(supabase, "advance_orders", "advance_number", "ADV-");
  const receivedPaise = Math.min(parsed.initialAdvancePaise, parsed.totalOrderValuePaise);
  const balancePaise = parsed.totalOrderValuePaise - receivedPaise;
  const status = balancePaise === 0 ? "SETTLED" : receivedPaise > 0 ? "PARTLY_PAID" : "OPEN";

  const { data, error } = await supabase
    .from("advance_orders")
    .insert({
      advance_number: advanceNumber,
      customer_id: parsed.customerId,
      invoice_id: parsed.invoiceId || null,
      business_division: parsed.businessDivision,
      total_order_value_paise: parsed.totalOrderValuePaise,
      received_paise: receivedPaise,
      balance_paise: balancePaise,
      status,
      next_due_date: parsed.instalments[0]?.dueDate || null,
      notes: parsed.notes || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create advance order: ${error?.message || "Unknown error"}`);
  }

  const advId = String((data as { id: string }).id);
  await supabase.from("advance_instalments").insert(
    parsed.instalments.map((inst, idx) => ({
      advance_id: advId,
      instalment_number: inst.instalmentNumber || idx + 1,
      amount_paise: inst.amountPaise,
      due_date: inst.dueDate,
      status: "PENDING",
    })) as never
  );

  for (const [idx, inst] of parsed.instalments.entries()) {
    if (inst.status === "PAID") {
      await settleAdvanceInstalment(advId, String((await getAdvanceOrderById(advId))!.instalments[idx].id), (inst.paymentMode || "BANK_TRANSFER") as "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE", inst.paidDate);
    }
  }

  await recordAudit({
    action: "CREATE_ADVANCE_ORDER",
    entityType: "ADVANCE_ORDER",
    entityId: advId,
    metadata: { advanceNumber, totalOrderValuePaise: parsed.totalOrderValuePaise },
  });

  return (await getAdvanceOrderById(advId))!;
}

export async function markAdvanceInstalmentPaid(
  advanceId: string,
  instalmentId: string,
  paymentMode: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE",
  paymentDate?: string
): Promise<AdvanceOrderEntity> {
  const effectiveDate = paymentDate || new Date().toISOString().split("T")[0];
  const paymentId = await settleAdvanceInstalment(advanceId, instalmentId, paymentMode, effectiveDate);

  await recordAudit({
    action: "SETTLE_ADVANCE_INSTALMENT",
    entityType: "ADVANCE_ORDER",
    entityId: advanceId,
    metadata: { instalmentId, paymentId, paymentMode },
  });

  return (await getAdvanceOrderById(advanceId))!;
}

async function settleAdvanceInstalment(
  advanceId: string,
  instalmentId: string,
  paymentMode: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE",
  paymentDate?: string
): Promise<string> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase.rpc("settle_advance_instalment_atomic", {
    p_advance_id: advanceId,
    p_instalment_id: instalmentId,
    p_payment_mode: paymentMode,
    p_payment_date: paymentDate || new Date().toISOString().split("T")[0],
    p_idempotency_key: `advance:${advanceId}:instalment:${instalmentId}`,
  } as never);
  if (error || !data) throw new Error(error?.message || "Failed to settle advance instalment.");
  return String(data);
}

export async function allocateAdvanceToInvoice(
  advanceId: string,
  invoiceId: string,
  amountPaise: number,
  idempotencyKey?: string
): Promise<{ success: boolean; allocationId?: string; error?: string }> {
  const { session, supabase } = await requireAdminSession();
  const { data, error } = await supabase.rpc("allocate_advance_to_invoice_atomic", {
    p_advance_id: advanceId,
    p_invoice_id: invoiceId,
    p_amount_paise: amountPaise,
    p_actor_email: session.profile.email,
    p_idempotency_key: idempotencyKey || `alloc:${advanceId}:${invoiceId}:${amountPaise}`,
  } as never);

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to allocate advance to invoice." };
  }

  await recordAudit({
    action: "ALLOCATE_ADVANCE_TO_INVOICE",
    entityType: "ADVANCE_ORDER",
    entityId: advanceId,
    metadata: { invoiceId, amountPaise, allocationId: String(data) },
  });

  return { success: true, allocationId: String(data) };
}

export async function editAdvanceOrder(input: {
  advanceId: string;
  totalOrderValuePaise: number;
  notes?: string;
  reason: string;
  pendingInstalments: { amountPaise: number; dueDate: string }[];
}): Promise<AdvanceOrderEntity> {
  const { session, supabase } = await requireAdminSession();
  const existing = await getAdvanceOrderById(input.advanceId);
  if (!existing) throw new Error("Advance order not found.");
  if (!input.reason?.trim()) throw new Error("Audit reason is required to edit an advance order.");
  if (input.totalOrderValuePaise < existing.receivedPaise) {
    throw new Error(
      `Edited order value (${input.totalOrderValuePaise} paise) cannot be less than already received amount (${existing.receivedPaise} paise).`
    );
  }

  const paidInstalments = existing.instalments.filter((i) => i.status === "PAID");
  const nextNumberStart = paidInstalments.reduce((max, i) => Math.max(max, i.instalmentNumber), 0) + 1;

  const newBalance = Math.max(0, input.totalOrderValuePaise - existing.receivedPaise);
  const newStatus = newBalance === 0 ? "SETTLED" : existing.receivedPaise > 0 ? "PARTLY_PAID" : "OPEN";
  const nextDue = input.pendingInstalments.map((x) => x.dueDate).sort()[0] || null;

  await supabase
    .from("advance_instalments")
    .delete()
    .eq("advance_id", input.advanceId)
    .neq("status", "PAID");

  if (input.pendingInstalments.length > 0) {
    await supabase.from("advance_instalments").insert(
      input.pendingInstalments.map((inst, idx) => ({
        advance_id: input.advanceId,
        instalment_number: nextNumberStart + idx,
        amount_paise: inst.amountPaise,
        due_date: inst.dueDate,
        status: "PENDING",
      })) as never
    );
  }

  const { error: updErr } = await supabase
    .from("advance_orders")
    .update({
      total_order_value_paise: input.totalOrderValuePaise,
      balance_paise: newBalance,
      status: newStatus,
      next_due_date: nextDue,
      notes: input.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", input.advanceId);

  if (updErr) throw new Error(updErr.message);

  await recordAudit({
    action: "EDIT_ADVANCE_ORDER",
    entityType: "ADVANCE_ORDER",
    entityId: input.advanceId,
    metadata: {
      actor: session.profile.email,
      reason: input.reason.trim(),
      oldValue: {
        totalOrderValuePaise: existing.totalOrderValuePaise,
        notes: existing.notes,
        pendingCount: existing.instalments.filter((i) => i.status !== "PAID").length,
      },
      newValue: {
        totalOrderValuePaise: input.totalOrderValuePaise,
        notes: input.notes?.trim() || null,
        pendingCount: input.pendingInstalments.length,
      },
    },
  });

  return (await getAdvanceOrderById(input.advanceId))!;
}
