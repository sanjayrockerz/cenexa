"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AlertTriangle, Info, CheckCircle2, Calendar, Clock, ExternalLink, Check, Volume2 } from "lucide-react";

interface AlertItem {
  id: string;
  type: "OVERDUE" | "UPCOMING_DUE" | "INQUIRY" | "PAYMENT_RECEIVED" | "MEETING";
  title: string;
  subtitle: string;
  timestamp: string;
  link: string;
  snoozed?: boolean;
  resolved?: boolean;
}

const INITIAL_ALERTS: AlertItem[] = [
  {
    id: "alt-1",
    type: "OVERDUE",
    title: "Overdue Payment Alarm — Metro Retail (CUS-0003)",
    subtitle: "Invoice INV-2026-0003 balance of ₹45,000 has crossed terms (18 days overdue). Immediate phone follow-up required.",
    timestamp: "18 days overdue",
    link: "/admin/finance/invoices",
  },
  {
    id: "alt-2",
    type: "UPCOMING_DUE",
    title: "Advance Instalment Due in 2 Days — Apex Dental (CUS-0004)",
    subtitle: "Milestone payment tranche of ₹25,000 due on 2026-11-28 for Dental Clinic Booking Web App.",
    timestamp: "Due in 2 days",
    link: "/admin/finance/advances",
  },
  {
    id: "alt-3",
    type: "MEETING",
    title: "Client Creative Shoot Tomorrow — Studio Creative",
    subtitle: "Reels photoshoot slated at Koramangala studio at 3:30 PM. Assigned lead: Maya R.",
    timestamp: "Tomorrow at 3:30 PM",
    link: "/admin/calendar",
  },
  {
    id: "alt-4",
    type: "INQUIRY",
    title: "New Website Intake — Rohan Varma",
    subtitle: "Prospective customer submitted an inquiry for Cloud Billing and E-Commerce website development.",
    timestamp: "Today at 2:20 PM",
    link: "/admin/inquiries",
  },
  {
    id: "alt-5",
    type: "PAYMENT_RECEIVED",
    title: "Inward UPI Payment Verified — ABC Technologies",
    subtitle: "ABC Technologies successfully settled ₹25,000 via UPI (Ref: TXN-2026-081).",
    timestamp: "Today at 11:45 AM",
    link: "/admin/finance/payments",
  },
];

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);

  const handleResolve = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, resolved: true } : a)));
  };

  const handleSnooze = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, snoozed: true } : a)));
  };

  const activeAlerts = alerts.filter((a) => !a.resolved && !a.snoozed);
  const resolvedCount = alerts.filter((a) => a.resolved).length;

  return (
    <AdminModulePage
      title="Notification center &amp; alarms"
      description="System alerts, payment follow-up alarms, renewal notifications, and public website lead pings."
      badge="SYSTEM / NOTIFICATIONS"
      primaryActionLabel="Clear All"
      stats={[
        { label: "Active Alarms", value: String(activeAlerts.length), change: "Action required" },
        { label: "Resolved Today", value: String(resolvedCount) },
        { label: "Lead Time", value: "2 Days Before" },
        { label: "Sound Chime", value: "Enabled" },
      ]}
    >
      <div className="space-y-4">
        {/* Info banner per Section 9 */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-blue-900 text-xs">
          <span>
            <strong>Due Date Alarm Engine (Section 9):</strong> Due date alarms trigger automatically 2 days prior to instalment deadlines and stay visible until marked paid or actioned.
          </span>
          <span className="flex items-center gap-1 font-bold text-blue-700">
            <Volume2 size={14} /> Chime Active
          </span>
        </div>

        <div className="space-y-3">
          {alerts.map((alt) => {
            if (alt.resolved) return null;

            return (
              <div
                key={alt.id}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                  alt.snoozed
                    ? "opacity-50 bg-slate-50 border-slate-200"
                    : alt.type === "OVERDUE"
                    ? "border-red-200 bg-red-50/40"
                    : alt.type === "UPCOMING_DUE"
                    ? "border-amber-200 bg-amber-50/40"
                    : alt.type === "INQUIRY"
                    ? "border-blue-200 bg-blue-50/40"
                    : alt.type === "MEETING"
                    ? "border-purple-200 bg-purple-50/40"
                    : "border-emerald-200 bg-emerald-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      alt.type === "OVERDUE"
                        ? "bg-red-100 text-red-600"
                        : alt.type === "UPCOMING_DUE"
                        ? "bg-amber-100 text-amber-700"
                        : alt.type === "INQUIRY"
                        ? "bg-blue-100 text-[#124BFF]"
                        : alt.type === "MEETING"
                        ? "bg-purple-100 text-purple-700"
                        : "bg-emerald-100 text-emerald-600"
                    }`}
                  >
                    {alt.type === "OVERDUE" && <AlertTriangle size={17} />}
                    {alt.type === "UPCOMING_DUE" && <Clock size={17} />}
                    {alt.type === "INQUIRY" && <Info size={17} />}
                    {alt.type === "MEETING" && <Calendar size={17} />}
                    {alt.type === "PAYMENT_RECEIVED" && <CheckCircle2 size={17} />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-xs text-slate-900">{alt.title}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-mono">
                        {alt.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{alt.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Link
                    href={alt.link}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                  >
                    <span>View Record</span>
                    <ExternalLink size={12} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleSnooze(alt.id)}
                    className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                  >
                    Snooze
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolve(alt.id)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Check size={12} /> Actioned
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminModulePage>
  );
}
