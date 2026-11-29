import { getInvoices } from "./invoices";
import { getAdvanceOrders } from "./advances";
import { getDb } from "./db";
import { formatPaise } from "@/types/admin";

export interface SystemAlert {
  id: string;
  type: "OVERDUE" | "UPCOMING_DUE" | "INQUIRY" | "PAYMENT_RECEIVED" | "PROJECT_MILESTONE";
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  subtitle: string;
  amountPaise?: number;
  entityId: string;
  link: string;
  timestamp: string;
  dueDate?: string;
  resolved?: boolean;
}

export async function getSystemAlerts(): Promise<{
  alerts: SystemAlert[];
  overdueCount: number;
  upcomingCount: number;
  inquiryCount: number;
  totalActiveCount: number;
  totalOverduePaise: number;
}> {
  const db = getDb();
  const [invoices, advances] = await Promise.all([
    getInvoices(),
    getAdvanceOrders(),
  ]);

  const todayStr = new Date().toISOString().split("T")[0];
  const today = new Date(todayStr);

  const reminderDays = db.settings.reminderLeadDays || 2;
  const horizonDate = new Date(today);
  horizonDate.setDate(horizonDate.getDate() + reminderDays);
  const horizonStr = horizonDate.toISOString().split("T")[0];

  const alerts: SystemAlert[] = [];
  let totalOverduePaise = 0;

  // 1. Invoices Overdue & Upcoming Due
  for (const inv of invoices) {
    if (inv.balancePaise > 0 && inv.status !== "PAID" && inv.status !== "CANCELLED") {
      const invDueDate = inv.dueDate;
      if (invDueDate < todayStr) {
        // Overdue
        const diffDays = Math.max(1, Math.floor((today.getTime() - new Date(invDueDate).getTime()) / (1000 * 60 * 60 * 24)));
        totalOverduePaise += inv.balancePaise;
        alerts.push({
          id: `alt-inv-overdue-${inv.id}`,
          type: "OVERDUE",
          severity: "CRITICAL",
          title: `Overdue Payment Alarm — ${inv.customerName}`,
          subtitle: `Invoice ${inv.invoiceNumber} balance of ${formatPaise(inv.balancePaise)} is ${diffDays} day${diffDays > 1 ? "s" : ""} overdue (Due: ${inv.dueDate}). Phone follow-up required.`,
          amountPaise: inv.balancePaise,
          entityId: inv.id,
          link: `/admin/finance/invoices`,
          timestamp: `${diffDays} day${diffDays > 1 ? "s" : ""} overdue`,
          dueDate: inv.dueDate,
        });
      } else if (invDueDate <= horizonStr) {
        // Upcoming due
        alerts.push({
          id: `alt-inv-due-${inv.id}`,
          type: "UPCOMING_DUE",
          severity: "WARNING",
          title: `Payment Tranche Due Soon — ${inv.customerName}`,
          subtitle: `Invoice ${inv.invoiceNumber} balance of ${formatPaise(inv.balancePaise)} is due on ${inv.dueDate}.`,
          amountPaise: inv.balancePaise,
          entityId: inv.id,
          link: `/admin/finance/invoices`,
          timestamp: `Due on ${inv.dueDate}`,
          dueDate: inv.dueDate,
        });
      }
    }
  }

  // 2. Advance Instalments
  for (const adv of advances) {
    if (adv.instalments) {
      for (const inst of adv.instalments) {
        if (inst.status !== "PAID") {
          if (inst.dueDate < todayStr) {
            alerts.push({
              id: `alt-adv-overdue-${inst.id}`,
              type: "OVERDUE",
              severity: "CRITICAL",
              title: `Overdue Advance Tranche — ${adv.customerName}`,
              subtitle: `Tranche ${inst.instalmentNumber} (${formatPaise(inst.amountPaise)}) for ${adv.advanceNumber} was due on ${inst.dueDate}.`,
              amountPaise: inst.amountPaise,
              entityId: adv.id,
              link: `/admin/finance/advances`,
              timestamp: `Overdue since ${inst.dueDate}`,
              dueDate: inst.dueDate,
            });
          } else if (inst.dueDate <= horizonStr) {
            alerts.push({
              id: `alt-adv-due-${inst.id}`,
              type: "UPCOMING_DUE",
              severity: "WARNING",
              title: `Advance Instalment Due — ${adv.customerName}`,
              subtitle: `Instalment ${inst.instalmentNumber} of ${formatPaise(inst.amountPaise)} due on ${inst.dueDate}.`,
              amountPaise: inst.amountPaise,
              entityId: adv.id,
              link: `/admin/finance/advances`,
              timestamp: `Due ${inst.dueDate}`,
              dueDate: inst.dueDate,
            });
          }
        }
      }
    }
  }

  // 3. New Inquiries
  if (db.inquiries) {
    for (const inq of db.inquiries) {
      if (inq.status === "NEW") {
        alerts.push({
          id: `alt-inq-${inq.id}`,
          type: "INQUIRY",
          severity: "INFO",
          title: `New Client Inquiry — ${inq.name}`,
          subtitle: `${inq.name} (${inq.email || inq.phone}) submitted an intake for ${inq.services?.join(", ") || "development"}.`,
          entityId: inq.id,
          link: `/admin/inquiries`,
          timestamp: inq.createdAt ? new Date(inq.createdAt).toLocaleDateString() : "Recent",
        });
      }
    }
  }

  const overdueCount = alerts.filter((a) => a.type === "OVERDUE").length;
  const upcomingCount = alerts.filter((a) => a.type === "UPCOMING_DUE").length;
  const inquiryCount = alerts.filter((a) => a.type === "INQUIRY").length;

  return {
    alerts,
    overdueCount,
    upcomingCount,
    inquiryCount,
    totalActiveCount: alerts.length,
    totalOverduePaise,
  };
}
