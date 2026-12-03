"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { getInvoices } from "./invoices";
import { getAdvanceOrders } from "./advances";
import { getInquiries } from "./inquiries";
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

  const [invoices, advances, inquiries, { data: stateRows }] = await Promise.all([
    getInvoices(),
    getAdvanceOrders(),
    getInquiries(),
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
