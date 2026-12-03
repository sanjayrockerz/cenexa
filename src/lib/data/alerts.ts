"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { getInvoices } from "./invoices";
import { getAdvanceOrders } from "./advances";
import { getInquiries } from "./inquiries";
import { getCalendarEvents } from "./calendar";
import { getInternshipApplications } from "./internships";
import { getWorkerPayrollSummaries } from "./payroll";
import { getClientSpends } from "./client-spend";
import { recordAudit } from "./audit";

export interface SystemAlert {
  id: string;
  category: "OVERDUE_INVOICE" | "UPCOMING_DUE" | "ADVANCE_TRANCHE" | "NEW_INQUIRY";
  type: "OVERDUE" | "UPCOMING_DUE" | "INQUIRY";
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  subtitle: string;
  description: string;
  amountPaise?: number;
  entityId: string;
  entityCode?: string;
  href: string;
  link: string;
  dueDate?: string;
  timestamp: string;
  resolved?: boolean;
}

export async function getSystemAlerts(): Promise<{
  alerts: SystemAlert[];
  overdueCount: number;
  upcomingDueCount: number;
  upcomingCount: number;
  unreadInquiriesCount: number;
  totalActionRequired: number;
  totalActiveCount: number;
}> {
  const { supabase } = await requireAdminSession();

  const [invoices, advances, inquiries, meetings, applications, payrollSummaries, clientSpends, { data: stateRows }] =
    await Promise.all([
      getInvoices(),
      getAdvanceOrders(),
      getInquiries(),
      getCalendarEvents().catch(() => []),
      getInternshipApplications().catch(() => []),
      getWorkerPayrollSummaries().catch(() => []),
      getClientSpends().catch(() => []),
      supabase.from("notification_states").select("alert_key, state, snoozed_until"),
    ]);

  const nowMs = Date.now();
  const suppressedKeys = new Set<string>();
  for (const st of (stateRows || []) as { alert_key: string; state: string; snoozed_until?: string | null }[]) {
    if (st.state === "RESOLVED") {
      suppressedKeys.add(st.alert_key);
    } else if (st.state === "SNOOZED" && st.snoozed_until) {
      if (new Date(st.snoozed_until).getTime() > nowMs) {
        suppressedKeys.add(st.alert_key);
      }
    }
  }

  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];
  const leadLimit = new Date(now);
  leadLimit.setDate(leadLimit.getDate() + 3);
  const leadLimitStr = leadLimit.toISOString().split("T")[0];

  const alerts: SystemAlert[] = [];
  let overdueCount = 0;
  let upcomingDueCount = 0;
  let unreadInquiriesCount = 0;

  for (const inv of invoices) {
    if (inv.status === "PAID" || inv.status === "DRAFT" || inv.status === "CANCELLED" || inv.balancePaise <= 0) {
      continue;
    }

    if (inv.dueDate < todayStr || inv.status === "OVERDUE") {
      overdueCount++;
      const desc = `Due ${inv.dueDate}. Balance ₹${(inv.balancePaise / 100).toLocaleString("en-IN")}.`;
      alerts.push({
        id: `alert-ovd-${inv.id}`,
        category: "OVERDUE_INVOICE",
        type: "OVERDUE",
        severity: "CRITICAL",
        title: `Overdue: ${inv.invoiceNumber} (${inv.customerName})`,
        subtitle: desc,
        description: desc,
        amountPaise: inv.balancePaise,
        entityId: inv.id,
        entityCode: inv.invoiceNumber,
        href: "/admin/finance/invoices",
        link: "/admin/finance/invoices",
        dueDate: inv.dueDate,
        timestamp: inv.dueDate,
      });
    } else if (inv.dueDate >= todayStr && inv.dueDate <= leadLimitStr) {
      upcomingDueCount++;
      const desc = `Due ${inv.dueDate}. Remaining ₹${(inv.balancePaise / 100).toLocaleString("en-IN")}.`;
      alerts.push({
        id: `alert-due-${inv.id}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        severity: "WARNING",
        title: `Due Soon: ${inv.invoiceNumber} (${inv.customerName})`,
        subtitle: desc,
        description: desc,
        amountPaise: inv.balancePaise,
        entityId: inv.id,
        entityCode: inv.invoiceNumber,
        href: "/admin/finance/invoices",
        link: "/admin/finance/invoices",
        dueDate: inv.dueDate,
        timestamp: inv.dueDate,
      });
    }
  }

  for (const adv of advances) {
    if (adv.status === "SETTLED") continue;
    for (const inst of adv.instalments) {
      if (inst.status === "PAID") continue;
      if (inst.dueDate < todayStr) {
        overdueCount++;
        const desc = `Instalment #${inst.instalmentNumber} overdue since ${inst.dueDate}.`;
        alerts.push({
          id: `alert-adv-ovd-${inst.id}`,
          category: "ADVANCE_TRANCHE",
          type: "OVERDUE",
          severity: "CRITICAL",
          title: `Overdue Instalment: ${adv.advanceNumber} (${adv.customerName})`,
          subtitle: desc,
          description: desc,
          amountPaise: inst.amountPaise,
          entityId: adv.id,
          entityCode: adv.advanceNumber,
          href: "/admin/finance/advances",
          link: "/admin/finance/advances",
          dueDate: inst.dueDate,
          timestamp: inst.dueDate,
        });
      }
    }
  }

  for (const inq of inquiries) {
    if (inq.status === "NEW") {
      unreadInquiriesCount++;
      const desc = `${inq.services.join(", ") || "Consultation"} (${inq.phone})`;
      alerts.push({
        id: `alert-inq-${inq.id}`,
        category: "NEW_INQUIRY",
        type: "INQUIRY",
        severity: "INFO",
        title: `New Inquiry: ${inq.name}`,
        subtitle: desc,
        description: desc,
        entityId: inq.id,
        href: "/admin/inquiries",
        link: "/admin/inquiries",
        timestamp: inq.createdAt,
      });
    }
  }

  for (const mtg of meetings) {
    if (mtg.status === "PLANNED" && mtg.eventDate >= todayStr && mtg.eventDate <= leadLimitStr) {
      upcomingDueCount++;
      const desc = `${mtg.eventType} with ${mtg.customerName} on ${mtg.eventDate} at ${mtg.eventTime}`;
      alerts.push({
        id: `alert-mtg-${mtg.id}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        severity: "INFO",
        title: `Scheduled: ${mtg.title}`,
        subtitle: desc,
        description: desc,
        entityId: mtg.id,
        href: "/admin/calendar",
        link: "/admin/calendar",
        dueDate: mtg.eventDate,
        timestamp: mtg.eventDate,
      });
    }
  }

  for (const app of applications) {
    if (app.status === "NEW") {
      unreadInquiriesCount++;
      const desc = `${app.roleApplied} (${app.email})`;
      alerts.push({
        id: `alert-app-${app.id}`,
        category: "NEW_INQUIRY",
        type: "INQUIRY",
        severity: "INFO",
        title: `New Application: ${app.fullName}`,
        subtitle: desc,
        description: desc,
        entityId: app.id,
        href: "/admin/management/internships",
        link: "/admin/management/internships",
        timestamp: app.appliedDate,
      });
    }
  }

  for (const w of payrollSummaries) {
    if (w.outstandingLiabilityPaise > 0) {
      upcomingDueCount++;
      const desc = `Outstanding compensation liability ₹${(w.outstandingLiabilityPaise / 100).toLocaleString("en-IN")}`;
      alerts.push({
        id: `alert-pay-${w.workerId}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        severity: "WARNING",
        title: `Payroll Obligation: ${w.workerName}`,
        subtitle: desc,
        description: desc,
        amountPaise: w.outstandingLiabilityPaise,
        entityId: w.workerId,
        href: "/admin/finance/payroll",
        link: "/admin/finance/payroll",
        timestamp: todayStr,
      });
    }
  }

  const fundByCustomer = new Map<string, { name: string; deposited: number; spent: number }>();
  for (const sp of clientSpends) {
    if (sp.fundingType !== "PASS_THROUGH_FUND" || !sp.customerId) continue;
    const custName = sp.customerName || "Customer";
    const cur = fundByCustomer.get(sp.customerId) || { name: custName, deposited: 0, spent: 0 };
    cur.deposited += sp.budgetDepositedPaise || 0;
    cur.spent += sp.amountPaise || 0;
    fundByCustomer.set(sp.customerId, cur);
  }
  for (const [cid, f] of fundByCustomer.entries()) {
    const rem = f.deposited - f.spent;
    if (f.deposited > 0 && rem < 500000) {
      upcomingDueCount++;
      const desc = `Remaining client ad fund ₹${(Math.max(0, rem) / 100).toLocaleString("en-IN")}`;
      alerts.push({
        id: `alert-fund-${cid}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        severity: "WARNING",
        title: `Low Ad Fund: ${f.name}`,
        subtitle: desc,
        description: desc,
        amountPaise: Math.max(0, rem),
        entityId: cid,
        href: "/admin/management/client-spend",
        link: "/admin/management/client-spend",
        timestamp: todayStr,
      });
    }
  }

  const activeAlerts = alerts.filter((a) => !suppressedKeys.has(a.id));
  const activeOverdue = activeAlerts.filter((a) => a.type === "OVERDUE").length;
  const activeUpcoming = activeAlerts.filter((a) => a.type === "UPCOMING_DUE").length;
  const activeInquiries = activeAlerts.filter((a) => a.type === "INQUIRY").length;
  const totalActionRequired = activeOverdue + activeUpcoming + activeInquiries;

  return {
    alerts: activeAlerts,
    overdueCount: activeOverdue,
    upcomingDueCount: activeUpcoming,
    upcomingCount: activeUpcoming,
    unreadInquiriesCount: activeInquiries,
    totalActionRequired,
    totalActiveCount: totalActionRequired,
  };
}

export async function updateNotificationState(
  alertKey: string,
  state: "ACKNOWLEDGED" | "SNOOZED" | "RESOLVED"
): Promise<{ success: boolean }> {
  const { session, supabase } = await requireAdminSession();
  const snoozedUntil =
    state === "SNOOZED" ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null;

  const { error } = await supabase.from("notification_states").upsert(
    {
      alert_key: alertKey,
      state,
      snoozed_until: snoozedUntil,
      actor_email: session.profile.email,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "alert_key" }
  );

  if (error) {
    throw new Error(`Failed to persist notification state: ${error.message}`);
  }

  await recordAudit({
    action: `NOTIFICATION_${state}`,
    entityType: "NOTIFICATION",
    entityId: alertKey,
    metadata: { state, snoozedUntil },
  });

  return { success: true };
}

export interface PaymentFollowupRecord {
  id: string;
  alertKey: string;
  customerId?: string;
  channel: "NOTE" | "CALL" | "MESSAGE";
  remark: string;
  promisedDate?: string;
  actorEmail: string;
  createdAt: string;
}

export async function getPaymentFollowups(alertKey?: string): Promise<PaymentFollowupRecord[]> {
  const { supabase } = await requireAdminSession();
  let query = supabase
    .from("payment_followups")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (alertKey) {
    query = query.eq("alert_key", alertKey);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch payment follow-ups: ${error.message}`);
  }
  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    alertKey: String(r.alert_key),
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    channel: String(r.channel) as PaymentFollowupRecord["channel"],
    remark: String(r.remark),
    promisedDate: r.promised_date ? String(r.promised_date) : undefined,
    actorEmail: String(r.actor_email),
    createdAt: String(r.created_at),
  }));
}

export async function recordPaymentFollowup(input: {
  alertKey: string;
  customerId?: string;
  channel: "NOTE" | "CALL" | "MESSAGE";
  remark: string;
  promisedDate?: string;
}): Promise<PaymentFollowupRecord> {
  const { session, supabase } = await requireAdminSession();
  const remark = input.remark.trim();
  if (!remark) {
    throw new Error("Follow-up remark is required.");
  }
  const { data, error } = await supabase
    .from("payment_followups")
    .insert({
      alert_key: input.alertKey,
      customer_id: input.customerId || null,
      channel: input.channel,
      remark,
      promised_date: input.promisedDate || null,
      actor_email: session.profile.email,
    } as never)
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(error?.message || "Failed to record follow-up.");
  }
  await recordAudit({
    action: `FOLLOWUP_${input.channel}`,
    entityType: "NOTIFICATION",
    entityId: input.alertKey,
    metadata: { promisedDate: input.promisedDate || null },
  });
  const r = data as Record<string, unknown>;
  return {
    id: String(r.id),
    alertKey: String(r.alert_key),
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    channel: String(r.channel) as PaymentFollowupRecord["channel"],
    remark: String(r.remark),
    promisedDate: r.promised_date ? String(r.promised_date) : undefined,
    actorEmail: String(r.actor_email),
    createdAt: String(r.created_at),
  };
}
