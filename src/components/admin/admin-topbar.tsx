"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  Bell,
  RefreshCw,
  AlertTriangle,
  Info,
  Clock,
  X,
} from "lucide-react";
import { getSystemAlerts, SystemAlert, NotificationPrefs, updateNotificationStates } from "@/lib/data/alerts";

interface TopbarProps {
  onOpenMobile: () => void;
  hideHeader?: boolean;
}

export function AdminTopbar({ onOpenMobile, hideHeader = false }: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [overdueCount, setOverdueCount] = useState(0);
  const [dueTodayCount, setDueTodayCount] = useState(0);
  const [urgentKeys, setUrgentKeys] = useState<string[]>([]);
  const [dismissedSignature, setDismissedSignature] = useState("");
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const chimePlayedRef = useRef("");
  const playChime = useCallback(() => {
    try {
      const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      const context = new AudioContextConstructor();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, context.currentTime);
      gain.gain.setValueAtTime(0.06, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.35);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.35);
    } catch {
      // The visual reminder remains available when browser autoplay policy blocks audio.
    }
  }, []);
  const fetchAlerts = useCallback(async () => {
    try {
      setAlertError(null);
      const res = await getSystemAlerts({ page: 1, limit: 100 });
      setAlerts(res.alerts);
      setActiveCount(res.totalActiveCount);
      setOverdueCount(res.urgentOverdueCount);
      setDueTodayCount(res.urgentDueTodayCount);
      setUrgentKeys(res.urgentAlertKeys);
      setPrefs(res.notificationPrefs);
      const urgent = res.alerts.filter((a) =>
        (a.stateTag === "OVERDUE" || a.stateTag === "DUE_TODAY") && a.workflowState !== "ACKNOWLEDGED"
      );
      const batchKey = urgent.map((alarm) => [alarm.id, alarm.dueDate || "", alarm.amountPaise ?? ""].join(":")).join("|");
      if (res.notificationPrefs.soundAlarmEnabled && batchKey && batchKey !== chimePlayedRef.current) {
        chimePlayedRef.current = batchKey;
        playChime();
      }
    } catch (e) {
      setAlertError(e instanceof Error ? e.message : "Failed to load alerts.");
    }
  }, [playChime]);

  useEffect(() => {
    const refreshWhenActive = () => {
      if (document.visibilityState === "visible") void fetchAlerts();
    };
    refreshWhenActive();
    const interval = window.setInterval(refreshWhenActive, 120_000);
    window.addEventListener("focus", refreshWhenActive);
    document.addEventListener("visibilitychange", refreshWhenActive);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenActive);
      document.removeEventListener("visibilitychange", refreshWhenActive);
    };
  }, [fetchAlerts]);

  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbSection =
    segments.length <= 1
      ? "Workspace"
      : segments[1] === "finance"
      ? "Finance"
      : segments[1] === "management"
      ? "Management"
      : segments[1] === "system"
      ? "System"
      : "Workspace";

  const routeLabels: Record<string, string> = {
    admin: "Dashboard", customers: "Customers", projects: "Projects", services: "Services & Rates", leads: "Leads & CRM",
    calendar: "Calendar", inquiries: "Inquiries", finance: "Finance", invoices: "Billing & Invoices", payments: "Payments",
    advances: "Advances", "credit-emi": "EMI", refunds: "Refunds", expenses: "Expenses", payroll: "Payroll",
    management: "Management", workers: "Workers & Payroll", ownership: "Ownership", referrals: "Referrals", internships: "Internships",
    system: "System", notifications: "Notifications", settings: "Settings", "audit-logs": "Audit Logs", security: "Security",
    reports: "Analytics & Reports",
  };
  const routeKey = segments[segments.length - 1] || "admin";
  const isCustomerDetail = segments[1] === "customers" && segments.length > 2;
  const isProjectDetail = segments[1] === "projects" && segments.length > 2;
  const breadcrumbPage = isCustomerDetail ? "Customer Details" : isProjectDetail ? "Project Details" : routeLabels[routeKey] || "Record Details";

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      window.dispatchEvent(new Event("cenexa:admin-refresh"));
      router.refresh();
      await new Promise((resolve) => window.setTimeout(resolve, 250));
    } finally {
      setIsRefreshing(false);
    }
  };

  const urgentSignature = urgentKeys.join("|");
  const popupDismissed = Boolean(urgentSignature && dismissedSignature === urgentSignature);
  const showUrgentPopup = prefs?.popupAlarmEnabled !== false && urgentKeys.length > 0 && !popupDismissed;
  const handlePopupClose = () => {
    setDismissedSignature(urgentSignature);
    try { window.sessionStorage.setItem("cenexa:urgent-popup-dismissed", urgentSignature); } catch { /* Session storage is optional. */ }
  };
  const handlePopupState = async (state: "ACKNOWLEDGED" | "SNOOZED") => {
    if (!urgentKeys.length) return;
    const keys = urgentKeys;
    setDismissedSignature(urgentSignature);
    try { window.sessionStorage.setItem("cenexa:urgent-popup-dismissed", urgentSignature); } catch { /* Session storage is optional. */ }
    try {
      await updateNotificationStates(keys, state);
      await fetchAlerts();
    } catch (error) {
      setDismissedSignature("");
      try { window.sessionStorage.removeItem("cenexa:urgent-popup-dismissed"); } catch { /* Session storage is optional. */ }
      setAlertError(error instanceof Error ? error.message : "Could not update this reminder.");
    }
  };

  useEffect(() => {
    if (urgentKeys.length === 0) {
      setDismissedSignature("");
      try { window.sessionStorage.removeItem("cenexa:urgent-popup-dismissed"); } catch { /* Session storage is optional. */ }
      return;
    }
    try { setDismissedSignature(window.sessionStorage.getItem("cenexa:urgent-popup-dismissed") || ""); } catch { setDismissedSignature(""); }
  }, [urgentSignature, urgentKeys.length]);

  return (
    <>
    <header className={`${hideHeader ? "hidden" : ""} h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs`}>
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400 font-medium">{breadcrumbSection}</span>
          <span className="text-slate-300">/</span>
          <span className="text-[#0B1F40] font-semibold">{breadcrumbPage}</span>
        </nav>
      </div>

      {/* Keep the primary topbar actions focused on Notifications and Refresh. */}
      <div className="flex items-center gap-3">
        {/* Sync / Refresh Button */}
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="p-2 rounded-lg text-slate-400 hover:text-[#124BFF] hover:bg-slate-50 transition-colors"
          title="Refresh current page data"
          aria-label={isRefreshing ? "Refreshing current page data" : "Refresh current page data"}
        >
          <RefreshCw size={17} className={isRefreshing ? "animate-spin text-[#124BFF]" : ""} />
        </button>

        {/* Notification Bell with Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => { const next = !showNotifications; setShowNotifications(next); if (next) void fetchAlerts(); }}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 relative transition-colors"
            title="Notifications"
            aria-label={`Notifications${activeCount ? `, ${activeCount} active` : ""}`}
          >
            <Bell size={18} />
            {activeCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                {activeCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowNotifications(false)}
              />
              <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-1.5rem))] bg-white rounded-xl shadow-lg border border-slate-100 p-3 z-50 text-xs space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-[#0B1F40]">Notifications ({activeCount})</span>
                  <Link
                    href="/admin/system/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="text-[10px] text-[#124BFF] hover:underline"
                  >
                    Manage
                  </Link>
                </div>
                <div className="space-y-2 pt-1 max-h-72 overflow-y-auto">
                  {alerts.length === 0 ? (
                    <div className="py-4 text-center text-slate-400 text-xs">
                      No active reminders.
                    </div>
                  ) : (
                    alerts.slice(0, 5).map((alt) => (
                      <Link
                        key={alt.id}
                        href={alt.link}
                        onClick={() => setShowNotifications(false)}
                        className={`p-2 rounded-lg border block hover:opacity-90 transition-opacity ${
                          alt.type === "OVERDUE"
                            ? "bg-red-50/70 border-red-100 text-red-900"
                            : alt.type === "UPCOMING_DUE"
                            ? "bg-amber-50/70 border-amber-100 text-amber-900"
                            : "bg-blue-50/70 border-blue-100 text-blue-900"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {alt.type === "OVERDUE" ? (
                            <AlertTriangle size={14} className="text-red-600 mt-0.5 flex-shrink-0" />
                          ) : alt.type === "UPCOMING_DUE" ? (
                            <Clock size={14} className="text-amber-600 mt-0.5 flex-shrink-0" />
                          ) : (
                            <Info size={14} className="text-[#124BFF] mt-0.5 flex-shrink-0" />
                          )}
                          <div>
                            <p className="font-semibold text-[11px]">{alt.title}</p>
                            <p className="text-[10px] opacity-80 line-clamp-2 mt-0.5">{alt.subtitle}</p>
                          </div>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 text-center">
                  <Link
                    href="/admin/system/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="text-[11px] font-bold text-[#124BFF] hover:underline"
                  >
                    View All Notifications &amp; Alarms →
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

      </div>

    </header>

      {alertError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs shadow-lg">
          {alertError}
        </div>
      )}

      {showUrgentPopup && (
        <section role="dialog" aria-label="Urgent reminders" aria-live="polite" className="fixed bottom-4 right-4 z-50 w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-base font-bold text-[#0B1F40]">Urgent reminders</p><p className="mt-0.5 text-xs text-slate-500">Outstanding obligations need your attention</p></div>
            <button type="button" onClick={handlePopupClose} aria-label="Close urgent reminders" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={17} /></button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">
            <div className="flex justify-between py-2.5 text-sm"><span className="text-rose-700">Overdue obligations</span><strong>{overdueCount}</strong></div>
            <div className="flex justify-between py-2.5 text-sm"><span className="text-amber-700">Due-today obligations</span><strong>{dueTodayCount}</strong></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void handlePopupState("SNOOZED")} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Remind me later</button>
            <Link href="/admin/system/notifications" onClick={handlePopupClose} className="rounded-xl bg-[#124BFF] px-3 py-2.5 text-center text-xs font-semibold text-white hover:bg-blue-700">View due obligations</Link>
          </div>
        </section>
      )}
    </>
  );
}
