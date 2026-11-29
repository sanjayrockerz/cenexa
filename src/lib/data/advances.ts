import { z } from "zod";
import { AdvanceOrderEntity, AdvanceInstalmentEntity } from "@/types/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseClient } from "@/lib/supabase/client";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

export const advanceInstalmentInputSchema = z.object({
  amountPaise: z.number().int().min(1, "Amount must be greater than zero"),
  dueDate: z.string().min(1, "Due date is required"),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).default("PENDING"),
  paidDate: z.string().optional(),
  paymentMode: z.string().optional(),
});

export const createAdvanceOrderSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  businessDivision: z.enum(["WEB_DEV", "DIGITAL_MKT"]),
  totalOrderValuePaise: z.number().int().min(1, "Order value must be positive"),
  instalments: z.array(advanceInstalmentInputSchema).min(1, "At least one instalment is required"),
  notes: z.string().optional(),
});

export type CreateAdvanceOrderInput = z.infer<typeof createAdvanceOrderSchema>;

export async function getAdvanceOrders(division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"): Promise<AdvanceOrderEntity[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        let query = supabase.from("advance_orders").select(`
          *,
          instalments:advance_instalments(*),
          customer:customers(company_name)
        `);
        if (division && division !== "COMBINED") {
          query = query.eq("business_division", division);
        }
        const { data, error } = await query.order("created_at", { ascending: false });
        if (!error && data) {
          return (data as Array<Record<string, unknown>>).map((d) => ({
            id: String(d.id),
            advanceNumber: String(d.advance_number),
            customerId: String(d.customer_id),
            customerName: ((d.customer as Record<string, string>)?.company_name) || "Unknown Customer",
            invoiceId: d.invoice_id ? String(d.invoice_id) : undefined,
            businessDivision: d.business_division as "WEB_DEV" | "DIGITAL_MKT",
            totalOrderValuePaise: Number(d.total_order_value_paise),
            receivedPaise: Number(d.received_paise),
            balancePaise: Number(d.balance_paise),
            status: d.status as AdvanceOrderEntity["status"],
            nextDueDate: d.next_due_date ? String(d.next_due_date) : undefined,
            notes: d.notes ? String(d.notes) : undefined,
            instalments: ((d.instalments as Array<Record<string, unknown>>) || []).map((inst) => ({
              id: String(inst.id),
              advanceId: String(inst.advance_id),
              instalmentNumber: Number(inst.instalment_number),
              amountPaise: Number(inst.amount_paise),
              dueDate: String(inst.due_date),
              status: inst.status as AdvanceInstalmentEntity["status"],
              paidDate: inst.paid_date ? String(inst.paid_date) : undefined,
              paymentMode: inst.payment_mode ? String(inst.payment_mode) : undefined,
            })),
            createdAt: String(d.created_at),
            updatedAt: String(d.updated_at),
          }));
        }
      }
    } catch {
      // Fall through to database store
    }
  }

  const db = getDb();
  let list = [...db.advances];
  if (division && division !== "COMBINED") {
    list = list.filter((a) => a.businessDivision === division);
  }
  return list;
}

export async function getAdvanceOrderById(id: string): Promise<AdvanceOrderEntity | null> {
  const db = getDb();
  return db.advances.find((a) => a.id === id || a.advanceNumber === id) || null;
}

export async function createAdvanceOrder(
  input: CreateAdvanceOrderInput,
  actorEmail = "admin@cenexa.com"
): Promise<AdvanceOrderEntity> {
  const validated = createAdvanceOrderSchema.parse(input);
  const db = getDb();

  const customer = db.customers.find((c) => c.id === validated.customerId || c.code === validated.customerId);
  const advCode = `ADV-${String(db.meta.advanceSeq++).padStart(4, "0")}`;

  let totalReceived = 0;
  const instalments: AdvanceInstalmentEntity[] = validated.instalments.map((inst, idx) => {
    if (inst.status === "PAID") {
      totalReceived += inst.amountPaise;
    }
    return {
      id: `inst-${Date.now()}-${idx}`,
      instalmentNumber: idx + 1,
      amountPaise: inst.amountPaise,
      dueDate: inst.dueDate,
      status: inst.status,
      paidDate: inst.paidDate,
      paymentMode: inst.paymentMode,
    };
  });

  const balancePaise = Math.max(0, validated.totalOrderValuePaise - totalReceived);
  const status: AdvanceOrderEntity["status"] =
    balancePaise === 0 ? "SETTLED" : totalReceived > 0 ? "PARTLY_PAID" : "OPEN";

  const pendingInstalment = instalments.find((i) => i.status !== "PAID");

  const newAdvance: AdvanceOrderEntity = {
    id: `adv-${Date.now()}`,
    advanceNumber: advCode,
    customerId: validated.customerId,
    customerName: customer?.companyName || "Client Business",
    businessDivision: validated.businessDivision,
    totalOrderValuePaise: validated.totalOrderValuePaise,
    receivedPaise: totalReceived,
    balancePaise,
    status,
    nextDueDate: pendingInstalment?.dueDate,
    instalments,
    notes: validated.notes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.advances.unshift(newAdvance);
  saveDb(db);

  await recordAudit({
    action: "CREATE_ADVANCE_ORDER",
    entityType: "ADVANCE_ORDER",
    entityId: newAdvance.id,
    metadata: {
      advanceNumber: newAdvance.advanceNumber,
      totalOrderValuePaise: newAdvance.totalOrderValuePaise,
      customer: newAdvance.customerName,
    },
  });

  return newAdvance;
}

export async function markAdvanceInstalmentPaid(
  advanceId: string,
  instalmentId: string,
  paymentMode: string,
  actorEmail = "admin@cenexa.com"
): Promise<AdvanceOrderEntity> {
  const db = getDb();
  const adv = db.advances.find((a) => a.id === advanceId || a.advanceNumber === advanceId);
  if (!adv) throw new Error("Advance order not found");

  const inst = adv.instalments.find((i) => i.id === instalmentId);
  if (!inst) throw new Error("Instalment not found");

  inst.status = "PAID";
  inst.paidDate = new Date().toISOString().split("T")[0];
  inst.paymentMode = paymentMode;

  adv.receivedPaise += inst.amountPaise;
  adv.balancePaise = Math.max(0, adv.totalOrderValuePaise - adv.receivedPaise);
  adv.status = adv.balancePaise === 0 ? "SETTLED" : "PARTLY_PAID";

  const nextPending = adv.instalments.find((i) => i.status !== "PAID");
  adv.nextDueDate = nextPending?.dueDate;
  adv.updatedAt = new Date().toISOString();

  // Also record payment entry
  const payCode = `PAY-${String(db.meta.paymentSeq++).padStart(4, "0")}`;
  db.payments.unshift({
    id: `pay-${Date.now()}`,
    paymentNumber: payCode,
    customerId: adv.customerId,
    customerName: adv.customerName,
    businessDivision: adv.businessDivision,
    amountPaise: inst.amountPaise,
    paymentMode: (paymentMode as "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE") || "UPI_QR",
    paymentDate: inst.paidDate,
    referenceNote: `Advance instalment payment for ${adv.advanceNumber}`,
    allocationType: "ADVANCE_DEPOSIT",
    createdAt: new Date().toISOString(),
  });

  saveDb(db);

  await recordAudit({
    action: "RECORD_ADVANCE_INSTALMENT_PAYMENT",
    entityType: "ADVANCE_ORDER",
    entityId: adv.id,
    metadata: {
      advanceNumber: adv.advanceNumber,
      instalmentId,
      amountPaise: inst.amountPaise,
      newBalance: adv.balancePaise,
    },
  });

  return adv;
}
