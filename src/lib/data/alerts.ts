"use server";

import { requireAdminSession } from "@/lib/auth/require-admin";
import { getInvoices } from "./invoices";
import { getAdvanceOrders } from "./advances";
import { getCalendarEvents } from "./calendar";
import { getInternshipApplications } from "./internships";
import { getWorkerPayrollSummaries } from "./payroll";
import { recordAudit } from "./audit";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";
import { notificationDueState, notificationSnoozedUntil } from "@/lib/admin-controls/notification-time";

export interface SystemAlert {
  id: string;
  category:
    | "OVERDUE_INVOICE"
    | "UPCOMING_DUE"
    | "ADVANCE_TRANCHE"
    | "EMI_INSTALMENT"
    | "AGREEMENT_RENEWAL"
    | "RECURRING_EXPENSE"
    | "REFERRAL_PAYABLE"
    | "LEAD_FOLLOWUP"
    | "CUSTOMER_FOLLOWUP"
    | "NEW_APPLICATION";
  type: "OVERDUE" | "UPCOMING_DUE" | "APPLICATION";
  stateTag: "OVERDUE" | "DUE_TODAY" | "UPCOMING" | "INFO";
  severity: "CRITICAL" | "WARNING" | "INFO";
  businessDivision?: "WEB_DEV" | "DIGITAL_MKT" | "SHARED" | "COMBINED";
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  reminderReference?: string;
  instalmentNumber?: number;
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
  workflowState?: "ACKNOWLEDGED" | "SNOOZED" | "RESOLVED";
}

export interface NotificationPrefs {
  reminderLeadDays: number;
  overdueEscalationDays: number;
  popupAlarmEnabled: boolean;
  soundAlarmEnabled: boolean;
  snoozeDurationMinutes: number;
}

function getIstDateString(offsetDays = 0): string {
  const dt = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(dt);
}

export async function getSystemAlerts(filters: { division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"; status?: "ALL" | SystemAlert["stateTag"]; category?: SystemAlert["category"] | "ALL"; query?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number } = {}): Promise<{
  alerts: SystemAlert[];
  total: number;
  overdueCount: number;
  dueTodayCount: number;
  urgentOverdueCount: number;
  urgentDueTodayCount: number;
  urgentAlertKeys: string[];
  upcomingDueCount: number;
  upcomingCount: number;
  unreadApplicationsCount: number;
  totalActionRequired: number;
  totalActiveCount: number;
  notificationPrefs: NotificationPrefs;
}> {
  const { supabase } = await requireAdminSession();

  const [
    invoices,
    advances,
    meetings,
    applications,
    payrollSummaries,
    { data: stateRows },
    { data: settingsRow },
    { data: agreementRows },
    { data: recExpRows },
    { data: referralRows },
    { data: leadRows },
    { data: followupRows },
  ] = await Promise.all([
    getInvoices(),
    getAdvanceOrders(),
    getCalendarEvents().catch(() => []),
    getInternshipApplications().catch(() => []),
    getWorkerPayrollSummaries().catch(() => []),
    supabase.from("notification_states").select("alert_key, state, snoozed_until"),
    supabase.from("agency_settings").select("reminder_lead_days, overdue_escalation_days, popup_alarm_enabled, sound_alarm_enabled, snooze_duration_minutes").limit(1).maybeSingle(),
    supabase.from("commercial_agreements").select("id, agreement_code, name, customer_id, business_division, end_date, status").eq("status", "ACTIVE").not("end_date", "is", null),
    supabase.from("recurring_expense_schedules").select("id, category, vendor_name, business_division, amount_paise, next_occurrence_date, status").eq("status", "ACTIVE"),
    supabase.from("referral_partners").select("id, partner_code, partner_name, earned_paise, balance_paise, status").gt("balance_paise", 0).eq("status", "ACTIVE"),
    supabase.from("leads").select("id, lead_code, name, business_division, stage, next_follow_up_date").not("stage", "in", '("WON","LOST")').not("next_follow_up_date", "is", null),
    supabase.from("payment_followups").select("alert_key, customer_id, promised_date, remark").not("promised_date", "is", null).order("created_at", { ascending: false }),
  ]);

  const sRow = (settingsRow || {}) as Record<string, unknown>;
  const reminderLeadDays = Math.max(0, Number(sRow.reminder_lead_days ?? 3));
  const overdueEscalationDays = Math.max(1, Number(sRow.overdue_escalation_days ?? 35));
  const notificationPrefs: NotificationPrefs = {
    reminderLeadDays,
    overdueEscalationDays,
    popupAlarmEnabled: sRow.popup_alarm_enabled !== false,
    soundAlarmEnabled: sRow.sound_alarm_enabled !== false,
    snoozeDurationMinutes: Math.max(5, Number(sRow.snooze_duration_minutes ?? 1440)),
  };

  const nowMs = Date.now();
  const suppressedKeys = new Set<string>();
  const resolvedKeys = new Set<string>();
  const visibleWorkflowStates = new Map<string, SystemAlert["workflowState"]>();
  for (const st of (stateRows || []) as { alert_key: string; state: string; snoozed_until?: string | null }[]) {
    if (st.state === "RESOLVED") {
      resolvedKeys.add(st.alert_key);
    } else if (st.state === "SNOOZED" && st.snoozed_until) {
      if (new Date(st.snoozed_until).getTime() > nowMs) {
        suppressedKeys.add(st.alert_key);
      }
    } else if (st.state === "ACKNOWLEDGED") {
      visibleWorkflowStates.set(st.alert_key, "ACKNOWLEDGED");
    }
  }

  const todayStr = getIstDateString(0);
  const leadLimitStr = getIstDateString(reminderLeadDays);

  const alerts: SystemAlert[] = [];
  const invoicesWithActiveAdvance = new Set(advances.filter((advance) => advance.invoiceId && advance.balancePaise > 0 && advance.status !== "SETTLED" && advance.status !== "CANCELLED").map((advance) => advance.invoiceId as string));

  for (const inv of invoices) {
    if (inv.status === "PAID" || inv.status === "DRAFT" || inv.status === "CANCELLED" || inv.status === "REFUNDED" || inv.balancePaise <= 0) {
      continue;
    }
    if (invoicesWithActiveAdvance.has(inv.id)) continue;

    const dueState = notificationDueState(inv.dueDate, todayStr, leadLimitStr);
    if (dueState === "OVERDUE") {
      const overdueDays = Math.max(0, Math.floor((Date.parse(`${todayStr}T00:00:00Z`) - Date.parse(`${inv.dueDate}T00:00:00Z`)) / 86400000));
      const escalated = overdueDays >= overdueEscalationDays;
      const desc = `Due ${inv.dueDate}. ${overdueDays} calendar days overdue. Balance Rs. ${(inv.balancePaise / 100).toLocaleString("en-IN")}.${escalated ? " Escalation threshold reached; follow up now." : ""}`;
      alerts.push({
        id: `alert-ovd-${inv.id}`,
        category: "OVERDUE_INVOICE",
        type: "OVERDUE",
        stateTag: "OVERDUE",
        severity: "CRITICAL",
        businessDivision: inv.businessDivision,
        customerId: inv.customerId,
        reminderReference: inv.invoiceNumber,
        title: `${escalated ? "Escalated" : "Overdue"}: ${inv.invoiceNumber} (${inv.customerName})`,
        subtitle: desc,
        description: desc,
        amountPaise: inv.balancePaise,
        entityId: inv.id,
        entityCode: inv.invoiceNumber,
        href: `/admin/finance/invoices?invoiceId=${encodeURIComponent(inv.id)}`,
        link: `/admin/finance/invoices?invoiceId=${encodeURIComponent(inv.id)}`,
        dueDate: inv.dueDate,
        timestamp: inv.dueDate,
      });
    } else if (dueState === "DUE_TODAY" || dueState === "UPCOMING") {
      const isToday = dueState === "DUE_TODAY";
      const desc = `Due ${inv.dueDate}. Remaining ₹${(inv.balancePaise / 100).toLocaleString("en-IN")}.`;
      alerts.push({
        id: `alert-due-${inv.id}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        stateTag: isToday ? "DUE_TODAY" : "UPCOMING",
        severity: isToday ? "CRITICAL" : "WARNING",
        businessDivision: inv.businessDivision,
        customerId: inv.customerId,
        reminderReference: inv.invoiceNumber,
        title: `${isToday ? "Due Today" : "Due Soon"}: ${inv.invoiceNumber} (${inv.customerName})`,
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
    if (adv.status === "SETTLED" || adv.status === "CANCELLED" || adv.balancePaise <= 0) continue;
    for (const inst of adv.instalments) {
      if (inst.status !== "PENDING" && inst.status !== "OVERDUE") continue;
      if (inst.dueDate <= leadLimitStr) {
        const isOverdue = inst.dueDate < todayStr;
        const isDueToday = inst.dueDate === todayStr;
        const dueLabel = isOverdue ? "overdue" : isDueToday ? "due today" : "upcoming";
        const desc = `Instalment #${inst.instalmentNumber} ${dueLabel} on ${inst.dueDate}.`;
        alerts.push({
          id: `alert-adv-ovd-${inst.id}`,
          category: "ADVANCE_TRANCHE",
          type: "OVERDUE",
          stateTag: "OVERDUE",
          severity: "CRITICAL",
          businessDivision: adv.businessDivision,
          customerId: adv.customerId,
          reminderReference: adv.advanceNumber,
          instalmentNumber: inst.instalmentNumber,
          title: `Advance ${isOverdue ? "Overdue" : isDueToday ? "Due Today" : "Due Soon"}: ${adv.advanceNumber} (${adv.customerName})`,
          subtitle: desc,
          description: desc,
          amountPaise: inst.amountPaise,
          entityId: adv.id,
          entityCode: adv.advanceNumber,
          href: `/admin/finance/advances?advanceId=${encodeURIComponent(adv.id)}`,
          link: `/admin/finance/advances?advanceId=${encodeURIComponent(adv.id)}`,
          dueDate: inst.dueDate,
          timestamp: inst.dueDate,
        });
      }
    }
  }

  for (const mtg of meetings) {
    if ((mtg.status === "PLANNED" || mtg.status === "RESCHEDULED") && mtg.eventDate >= todayStr && mtg.eventDate <= leadLimitStr) {
      const desc = `${mtg.eventType} with ${mtg.customerName} on ${mtg.eventDate} at ${mtg.eventTime}`;
      alerts.push({
        id: `alert-mtg-${mtg.id}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        stateTag: mtg.eventDate === todayStr ? "DUE_TODAY" : "UPCOMING",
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
      const desc = `${app.roleApplied} (${app.email})`;
      alerts.push({
        id: `alert-app-${app.id}`,
        category: "NEW_APPLICATION",
        type: "APPLICATION",
        stateTag: "INFO",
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
      const desc = `Outstanding compensation liability ₹${(w.outstandingLiabilityPaise / 100).toLocaleString("en-IN")}`;
      alerts.push({
        id: `alert-pay-${w.workerId}`,
        category: "UPCOMING_DUE",
        type: "UPCOMING_DUE",
        stateTag: "UPCOMING",
        severity: "WARNING",
        title: `Payroll Obligation: ${w.workerName}`,
        subtitle: desc,
        description: desc,
        amountPaise: w.outstandingLiabilityPaise,
        entityId: w.workerId,
        href: `/admin/finance/payroll?workerId=${encodeURIComponent(w.workerId)}&action=payout`,
        link: `/admin/finance/payroll?workerId=${encodeURIComponent(w.workerId)}&action=payout`,
        timestamp: todayStr,
      });
    }
  }

  for (const partner of (referralRows || []) as { id: string; partner_code: string; partner_name: string; earned_paise: number; balance_paise: number }[]) {
    const payablePaise = Number(partner.balance_paise || 0);
    if (payablePaise <= 0) continue;
    const desc = `Unpaid earned commission Rs. ${(payablePaise / 100).toLocaleString("en-IN")}. Review and record a payout.`;
    alerts.push({
      id: `alert-referral-payable-${partner.id}-${partner.earned_paise}`,
      category: "REFERRAL_PAYABLE",
      type: "UPCOMING_DUE",
      stateTag: "UPCOMING",
      severity: "WARNING",
      title: `Referral commission payable: ${partner.partner_name}`,
      subtitle: desc,
      description: desc,
      amountPaise: payablePaise,
      entityId: partner.id,
      entityCode: partner.partner_code,
      href: `/admin/management/referrals?partnerId=${encodeURIComponent(partner.id)}&action=payout`,
      link: `/admin/management/referrals?partnerId=${encodeURIComponent(partner.id)}&action=payout`,
      timestamp: todayStr,
    });
  }

  for (const ag of (agreementRows || []) as { id: string; agreement_code: string; name: string; customer_id: string; business_division: "WEB_DEV" | "DIGITAL_MKT"; end_date: string }[]) {
    if (ag.end_date <= leadLimitStr) {
      const isOvd = ag.end_date < todayStr;
      const isToday = ag.end_date === todayStr;
      const desc = `Scheduled service term ${ag.agreement_code} ends ${ag.end_date}.`;
      alerts.push({
        id: `alert-agr-ren-${ag.id}`,
        category: "AGREEMENT_RENEWAL",
        type: isOvd ? "OVERDUE" : "UPCOMING_DUE",
        stateTag: isOvd ? "OVERDUE" : isToday ? "DUE_TODAY" : "UPCOMING",
        severity: isOvd ? "WARNING" : "INFO",
        businessDivision: ag.business_division,
        customerId: ag.customer_id,
        entityId: ag.id,
        entityCode: ag.agreement_code,
        href: `/admin/customers/${encodeURIComponent(ag.customer_id)}`,
        link: `/admin/customers/${encodeURIComponent(ag.customer_id)}`,
        dueDate: ag.end_date,
        timestamp: ag.end_date,
        title: `Service renewal due: ${ag.name}`,
        subtitle: desc,
        description: desc,
      });
    }
  }

  for (const re of (recExpRows || []) as { id: string; category: string; vendor_name?: string; business_division: "WEB_DEV" | "DIGITAL_MKT" | "SHARED"; amount_paise: number; next_occurrence_date: string }[]) {
    if (re.next_occurrence_date <= leadLimitStr) {
      const isOvd = re.next_occurrence_date < todayStr;
      const isToday = re.next_occurrence_date === todayStr;
      const desc = `Recurring ${re.category} due ${re.next_occurrence_date}.`;
      alerts.push({
        id: `alert-recexp-${re.id}-${re.next_occurrence_date}`,
        category: "RECURRING_EXPENSE",
        type: isOvd ? "OVERDUE" : "UPCOMING_DUE",
        stateTag: isOvd ? "OVERDUE" : isToday ? "DUE_TODAY" : "UPCOMING",
        severity: isOvd ? "WARNING" : "INFO",
        businessDivision: re.business_division,
        amountPaise: Number(re.amount_paise || 0),
        entityId: re.id,
        href: "/admin/finance/expenses",
        link: "/admin/finance/expenses",
        dueDate: re.next_occurrence_date,
        timestamp: re.next_occurrence_date,
        title: `Recurring Expense: ${re.vendor_name || re.category}`,
        subtitle: desc,
        description: desc,
      });
    }
  }

  for (const ld of (leadRows || []) as { id: string; lead_code: string; name: string; business_division: "WEB_DEV" | "DIGITAL_MKT"; next_follow_up_date: string }[]) {
    if (ld.next_follow_up_date <= leadLimitStr) {
      const isOvd = ld.next_follow_up_date < todayStr;
      const isToday = ld.next_follow_up_date === todayStr;
      const desc = `Lead follow-up scheduled ${ld.next_follow_up_date}.`;
      alerts.push({
        id: `alert-lead-${ld.id}`,
        category: "LEAD_FOLLOWUP",
        type: isOvd ? "OVERDUE" : "UPCOMING_DUE",
        stateTag: isOvd ? "OVERDUE" : isToday ? "DUE_TODAY" : "UPCOMING",
        severity: isOvd ? "WARNING" : "INFO",
        businessDivision: ld.business_division,
        entityId: ld.id,
        entityCode: ld.lead_code,
        href: "/admin",
        link: "/admin",
        dueDate: ld.next_follow_up_date,
        timestamp: ld.next_follow_up_date,
        title: `Lead Follow-up: ${ld.name}`,
        subtitle: desc,
        description: desc,
      });
    }
  }

  const obligationByKey = new Map(alerts.map((alert) => [alert.id, alert]));
  const latestPromises = new Map<string, { customerId: string | null; promisedDate: string; remark: string | null }>();
  for (const row of (followupRows || []) as { alert_key: string; customer_id: string | null; promised_date: string; remark: string | null }[]) {
    if (!latestPromises.has(row.alert_key)) latestPromises.set(row.alert_key, { customerId: row.customer_id, promisedDate: row.promised_date, remark: row.remark });
  }
  for (const [alertKey, followup] of latestPromises) {
    const obligation = obligationByKey.get(alertKey);
    if (!obligation || followup.promisedDate > leadLimitStr) continue;
    const isOverdue = followup.promisedDate < todayStr;
    const isToday = followup.promisedDate === todayStr;
    const dueLabel = isOverdue ? "overdue" : isToday ? "due today" : "upcoming";
    const subtitle = `Customer promised payment ${dueLabel} on ${followup.promisedDate}.${followup.remark ? ` ${followup.remark}` : ""}`;
    alerts.push({ ...obligation, id: `alert-promise-${alertKey}`, category: "CUSTOMER_FOLLOWUP", type: isOverdue ? "OVERDUE" : "UPCOMING_DUE", stateTag: isOverdue ? "OVERDUE" : isToday ? "DUE_TODAY" : "UPCOMING", severity: isOverdue || isToday ? "CRITICAL" : "WARNING", customerId: followup.customerId || obligation.customerId, title: `Promised payment ${dueLabel}: ${obligation.entityCode || obligation.title}`, subtitle, description: subtitle, dueDate: followup.promisedDate, timestamp: followup.promisedDate });
  }

  const activeAlerts = alerts.filter((alert) => {
    const paymentReminder = alert.category === "OVERDUE_INVOICE" || alert.category === "ADVANCE_TRANCHE";
    if (resolvedKeys.has(alert.id) && paymentReminder) { visibleWorkflowStates.set(alert.id, "ACKNOWLEDGED"); return true; }
    return !suppressedKeys.has(alert.id) && !resolvedKeys.has(alert.id);
  });
  const bounds = toBusinessTimestampBounds({ from: filters.dateFrom, to: filters.dateTo });
  const query = (filters.query || "").trim().toLocaleLowerCase();
  const matchingAlerts = activeAlerts.filter((alert) => {
    if (filters.division && filters.division !== "COMBINED" && alert.businessDivision && alert.businessDivision !== filters.division) return false;
    if (filters.status && filters.status !== "ALL" && alert.stateTag !== filters.status) return false;
    if (filters.category && filters.category !== "ALL" && alert.category !== filters.category) return false;
    if (bounds.from && (!alert.timestamp || !Number.isFinite(Date.parse(alert.timestamp)) || Date.parse(alert.timestamp) < Date.parse(bounds.from))) return false;
    if (bounds.toExclusive && (!alert.timestamp || !Number.isFinite(Date.parse(alert.timestamp)) || Date.parse(alert.timestamp) >= Date.parse(bounds.toExclusive))) return false;
    if (query && ![alert.title, alert.subtitle, alert.entityCode || "", alert.entityId].some((value) => value.toLocaleLowerCase().includes(query))) return false;
    return true;
  }).map((alert) => ({ ...alert, workflowState: visibleWorkflowStates.get(alert.id) })).sort((a, b) => {
    const priority = (state: SystemAlert["stateTag"]) => state === "OVERDUE" ? 0 : state === "DUE_TODAY" ? 1 : state === "UPCOMING" ? 2 : 3;
    return priority(a.stateTag) - priority(b.stateTag) || a.timestamp.localeCompare(b.timestamp);
  });
  const page = Math.max(1, filters.page || 1);
  const limit = Math.max(1, Math.min(100, filters.limit || 20));
  const pageAlerts = matchingAlerts.slice((page - 1) * limit, page * limit);
  const pageCustomerIds = [...new Set(pageAlerts.map((alert) => alert.customerId).filter((id): id is string => Boolean(id)))];
  const { data: pageCustomers, error: pageCustomersError } = pageCustomerIds.length
    ? await supabase.from("customers").select("id, company_name, phone").in("id", pageCustomerIds)
    : { data: [], error: null };
  if (pageCustomersError) throw new Error(`Unable to load notification customer contact details: ${pageCustomersError.message}`);
  const pageCustomerMap = new Map(((pageCustomers || []) as { id: string; company_name: string; phone: string | null }[]).map((customer) => [customer.id, customer]));
  const enrichedPageAlerts = pageAlerts.map((alert) => {
    const customer = alert.customerId ? pageCustomerMap.get(alert.customerId) : undefined;
    return customer ? { ...alert, customerName: customer.company_name, customerPhone: customer.phone || undefined } : alert;
  });
  const activeOverdue = matchingAlerts.filter((a) => a.stateTag === "OVERDUE").length;
  const activeDueToday = matchingAlerts.filter((a) => a.stateTag === "DUE_TODAY").length;
  const urgentAlerts = matchingAlerts.filter((alert) => (alert.stateTag === "OVERDUE" || alert.stateTag === "DUE_TODAY") && alert.workflowState !== "ACKNOWLEDGED");
  const activeUpcoming = matchingAlerts.filter((a) => a.stateTag === "UPCOMING").length;
  const activeApplications = matchingAlerts.filter((a) => a.type === "APPLICATION").length;
  const totalActionRequired = activeOverdue + activeDueToday + activeUpcoming + activeApplications;

  return {
    alerts: enrichedPageAlerts,
    total: matchingAlerts.length,
    overdueCount: activeOverdue,
    dueTodayCount: activeDueToday,
    urgentOverdueCount: urgentAlerts.filter((alert) => alert.stateTag === "OVERDUE").length,
    urgentDueTodayCount: urgentAlerts.filter((alert) => alert.stateTag === "DUE_TODAY").length,
    urgentAlertKeys: urgentAlerts.map((alert) => alert.id),
    upcomingDueCount: activeDueToday + activeUpcoming,
    upcomingCount: activeUpcoming,
    unreadApplicationsCount: activeApplications,
    totalActionRequired,
    totalActiveCount: totalActionRequired,
    notificationPrefs,
  };
}

export async function updateNotificationStates(alertKeys: string[], state: "ACKNOWLEDGED" | "SNOOZED"): Promise<{ success: boolean }> {
  const { session, supabase } = await requireAdminSession();
  const uniqueKeys = [...new Set(alertKeys.filter((key) => typeof key === "string" && key.length > 0))];
  if (uniqueKeys.length > 500) throw new Error("Too many notifications to update at once.");
  if (uniqueKeys.length === 0) return { success: true };
  const snoozeResult = state === "SNOOZED" ? await supabase.from("agency_settings").select("snooze_duration_minutes").limit(1).maybeSingle() : null;
  if (snoozeResult?.error) throw new Error(`Failed to load notification snooze preference: ${snoozeResult.error.message}`);
  const snoozeDuration = Math.max(5, Number((snoozeResult?.data as Record<string, unknown> | null)?.snooze_duration_minutes ?? 1440));
  const snoozedUntil = state === "SNOOZED" ? notificationSnoozedUntil(new Date(), snoozeDuration) : null;
  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from("notification_states").upsert(uniqueKeys.map((alert_key) => ({ alert_key, state, snoozed_until: snoozedUntil, actor_email: session.profile.email, updated_at: updatedAt })) as never, { onConflict: "alert_key" });
  if (error) throw new Error(`Failed to persist notification states: ${error.message}`);
  for (const alertKey of uniqueKeys) await recordAudit({ action: `NOTIFICATION_${state}`, entityType: "NOTIFICATION", entityId: alertKey, metadata: { state, snoozedUntil } });
  return { success: true };
}

export async function updateNotificationState(
  alertKey: string,
  state: "ACKNOWLEDGED" | "SNOOZED" | "RESOLVED"
): Promise<{ success: boolean }> {
  const { session, supabase } = await requireAdminSession();
const snoozeResult = state === "SNOOZED" ? await supabase.from("agency_settings").select("snooze_duration_minutes").limit(1).maybeSingle() : null;
  if (snoozeResult?.error) throw new Error(`Failed to load notification snooze preference: ${snoozeResult.error.message}`);
  const snoozeDuration = Math.max(5, Number((snoozeResult?.data as Record<string, unknown> | null)?.snooze_duration_minutes ?? 1440));
  const snoozedUntil = state === "SNOOZED" ? notificationSnoozedUntil(new Date(), snoozeDuration) : null;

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
