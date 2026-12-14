"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PhoneCall, Calendar, Save, Clock, CreditCard, MessageCircle } from "lucide-react";
import {
  SystemAlert,
  PaymentFollowupRecord,
  getPaymentFollowups,
  recordPaymentFollowup,
  updateNotificationState,
} from "@/lib/data/alerts";
import { formatPaise } from "@/types/admin";
import { buildWhatsAppUrl, paymentReminderWhatsAppMessage } from "@/lib/admin-controls/whatsapp";

export function PaymentFollowupsPanel({
  alerts,
  onRefresh,
  customerId,
}: {
  alerts: SystemAlert[];
  onRefresh: () => void;
  customerId?: string;
}) {
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [channel, setChannel] = useState<"CALL" | "MESSAGE" | "NOTE">("CALL");
  const [promisedDate, setPromisedDate] = useState("");
  const [remark, setRemark] = useState("");
  const [history, setHistory] = useState<PaymentFollowupRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const customerAlert: SystemAlert | undefined = customerId && alerts.length === 0
    ? {
        id: `customer-followup-${customerId}`,
        category: "CUSTOMER_FOLLOWUP",
        type: "UPCOMING_DUE",
        stateTag: "UPCOMING",
        severity: "INFO",
        customerId,
        entityId: customerId,
        title: "Customer follow-up",
        subtitle: "General customer activity note",
        description: "General customer activity note",
        timestamp: new Date().toISOString().slice(0, 10),
        link: `/admin/customers/${customerId}`,
        href: `/admin/customers/${customerId}`,
      }
    : undefined;
  const selectedAlert = alerts.find((a) => a.id === selectedKey) || alerts[0] || customerAlert;
  const whatsappReminderUrl = selectedAlert?.customerPhone && selectedAlert.amountPaise && selectedAlert.dueDate
    ? buildWhatsAppUrl(
        selectedAlert.customerPhone,
        paymentReminderWhatsAppMessage({
          customerName: selectedAlert.customerName || "Customer",
          invoiceNumber: selectedAlert.category === "OVERDUE_INVOICE" || selectedAlert.category === "UPCOMING_DUE"
            ? selectedAlert.reminderReference
            : undefined,
          obligationReference: selectedAlert.reminderReference,
          referenceLabel: selectedAlert.category === "EMI_INSTALMENT" ? "EMI Plan" : "Advance",
          balancePaise: selectedAlert.amountPaise,
          dueDate: selectedAlert.dueDate,
          instalmentNumber: selectedAlert.instalmentNumber,
        }),
      )
    : null;

  const loadHistory = useCallback(async (key?: string) => {
    try {
      const rows = await getPaymentFollowups(key || undefined);
      setHistory(rows);
    } catch {
      // Handled silently if none
    }
  }, []);
  const selectedAlertId = selectedAlert?.id;

  useEffect(() => {
    if (selectedAlertId) {
      setSelectedKey(selectedAlertId);
      void loadHistory(selectedAlertId);
    } else {
      void loadHistory();
    }
  }, [selectedAlertId, loadHistory]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert || !remark.trim() || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await recordPaymentFollowup({
        alertKey: selectedAlert.id,
        customerId: selectedAlert.customerId,
        channel,
        remark,
        promisedDate: promisedDate || undefined,
      });
      setRemark("");
      setPromisedDate("");
      setMsg("Follow-up logged to persistent customer history.");
      await loadHistory(selectedAlert.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-bold text-[#0B1F40]">Payment Follow-ups (Section 9)</h3>
          <p className="text-xs text-slate-500">
            Log phone calls, messages, notes &amp; promised payment dates for pending receivables.
          </p>
        </div>
        {selectedAlert && (
          <div className="text-right">
            <span className="text-sm font-bold font-mono text-rose-600 block">
              {selectedAlert.amountPaise ? formatPaise(selectedAlert.amountPaise) : "Action Due"}
            </span>
            <span className="text-[11px] font-semibold text-rose-500">{selectedAlert.type}</span>
          </div>
        )}
      </div>

      {alerts.length > 0 && (
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Pending Obligation</label>
          <select
            value={selectedAlert?.id || ""}
            onChange={(e) => {
              setSelectedKey(e.target.value);
              loadHistory(e.target.value);
            }}
            className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
          >
            {alerts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} — {a.subtitle}
              </option>
            ))}
          </select>
        </div>
      )}

      {msg && <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{msg}</div>}

      <form onSubmit={handleSave} className="space-y-3">
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Follow-up Activity</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as "CALL" | "MESSAGE" | "NOTE")}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
            >
              <option value="CALL">Phone call</option>
              <option value="MESSAGE">WhatsApp / Message</option>
              <option value="NOTE">Internal note</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Promised Payment Date</label>
            <div className="relative">
              <Calendar size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={promisedDate}
                onChange={(e) => setPromisedDate(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Follow-up Notes</label>
          <textarea
            rows={2}
            required
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="Customer response and agreed payment date"
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={busy || !selectedAlert}
          className="w-full py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B1F40] inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Save size={13} /> Save Follow-up
        </button>
      </form>

      <div className="pt-3 border-t border-slate-100 space-y-2">
        <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <PhoneCall size={13} className="text-[#124BFF]" /> Previous Activity ({history.length})
        </p>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">No follow-up history recorded for this item yet.</p>
        ) : (
          <div className="max-h-40 overflow-y-auto space-y-1.5">
            {history.map((h) => (
              <div key={h.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between gap-2">
                <div>
                  <span className="font-bold text-[#124BFF] mr-2">[{h.channel}]</span>
                  <span className="text-slate-700">{h.remark}</span>
                  {h.promisedDate && (
                    <span className="ml-2 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                      Promised: {h.promisedDate}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 font-mono flex-shrink-0">
                  {h.createdAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}

        {selectedAlert && (
          <div className="flex flex-wrap gap-2 pt-2">
            {whatsappReminderUrl ? (
              <a
                href={whatsappReminderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle size={12} /> Send WhatsApp reminder
              </a>
            ) : selectedAlert.customerId && selectedAlert.dueDate && (
              <span className="self-center text-[11px] text-slate-500">No valid customer mobile is configured for WhatsApp.</span>
            )}
            <button
              type="button"
              onClick={async () => {
                await updateNotificationState(selectedAlert.id, "SNOOZED");
                onRefresh();
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
            >
              <Clock size={12} /> Snooze 24h
            </button>
            <Link
              href={
                selectedAlert.customerId
                  ? `/admin/finance/payments?customerId=${encodeURIComponent(selectedAlert.customerId)}&invoiceId=${encodeURIComponent(selectedAlert.entityId)}`
                  : "/admin/finance/payments"
              }
              className="px-3 py-1.5 rounded-xl bg-[#124BFF] text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
            >
              <CreditCard size={12} /> Record Payment
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
