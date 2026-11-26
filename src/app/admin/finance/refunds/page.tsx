"use client";

import { useState, useEffect } from "react";
import { RotateCcw, Plus, AlertCircle, CheckCircle2, FileText } from "lucide-react";
import { RefundEntity, InvoiceEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import { getRefunds, createRefund, CreateRefundInput } from "@/lib/data/refunds";
import { getInvoices } from "@/lib/data/invoices";

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<RefundEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [refundRupees, setRefundRupees] = useState(5000);
  const [refundMode, setRefundMode] = useState<"CREDIT_NOTE" | "BANK_TRANSFER" | "UPI" | "CASH" | "CARD">("CREDIT_NOTE");
  const [reason, setReason] = useState("");

  const loadData = async () => {
    const [refs, invs] = await Promise.all([getRefunds(division), getInvoices({ division })]);
    setRefunds(refs);
    setInvoices(invs);
    if (invs.length > 0 && !selectedInvoiceId) {
      setSelectedInvoiceId(invs[0].id);
    }
  };

  useEffect(() => {
    loadData();
  }, [division]);

  const totalRefundedPaise = refunds.reduce((acc, curr) => acc + curr.refundAmountPaise, 0);

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoiceId || !reason) return;

    const payload: CreateRefundInput = {
      invoiceId: selectedInvoiceId,
      refundAmountPaise: rupeesToPaise(refundRupees),
      refundMode,
      reason,
    };

    await createRefund(payload);
    setIsModalOpen(false);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <RotateCcw size={13} />
            <span>FINANCE / ADJUSTMENTS</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Refunds &amp; Credit Notes</h1>
          <p className="text-xs text-slate-500 mt-1">
            Track customer refunds, credit notes, scope reductions, and automated analytics reversals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Issue Refund / Credit Note
        </button>
      </div>

      {/* KPI & Division Switch */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Adjustments / Refunds Issued</div>
          <div className="text-2xl font-bold font-mono text-rose-600 mt-1">
            {formatPaise(totalRefundedPaise)}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Reversed from gross revenue calculations</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Business Division</div>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold w-full">
            <button
              type="button"
              onClick={() => setDivision("COMBINED")}
              className={`flex-1 py-1.5 rounded-md text-center ${division === "COMBINED" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setDivision("WEB_DEV")}
              className={`flex-1 py-1.5 rounded-md text-center ${division === "WEB_DEV" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Web Dev
            </button>
            <button
              type="button"
              onClick={() => setDivision("DIGITAL_MKT")}
              className={`flex-1 py-1.5 rounded-md text-center ${division === "DIGITAL_MKT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Digital Mkt
            </button>
          </div>
        </div>
      </div>

      {/* Refunds Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/50 text-slate-400 font-semibold text-[11px] border-b border-slate-100">
              <tr>
                <th className="py-2.5 px-3">Refund Voucher</th>
                <th className="py-2.5 px-3">Linked Invoice</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Reason</th>
                <th className="py-2.5 px-3">Processed Date</th>
                <th className="py-2.5 px-3 text-right">Refund Amount</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {refunds.map((ref) => (
                <tr key={ref.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-rose-600 flex items-center gap-1.5">
                    <FileText size={13} /> {ref.refundNumber}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{ref.invoiceNumber}</td>
                  <td className="py-3 px-3 font-semibold text-slate-900">{ref.customerName}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                      {ref.businessDivision.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{ref.refundMode.replace("_", " ")}</td>
                  <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{ref.reason}</td>
                  <td className="py-3 px-3 text-slate-500">{ref.processedAt.split("T")[0]}</td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">
                    -{formatPaise(ref.refundAmountPaise)}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                      {ref.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">Issue Refund / Credit Note</h2>
            <form onSubmit={handleCreateRefund} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Target Invoice</label>
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => setSelectedInvoiceId(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.customerName} ({formatPaise(inv.totalPaise)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Refund Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={refundRupees}
                    onChange={(e) => setRefundRupees(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Refund Mode</label>
                  <select
                    value={refundMode}
                    onChange={(e) => setRefundMode(e.target.value as RefundEntity["refundMode"])}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="CREDIT_NOTE">Credit Note</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Reason / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Scope change or milestone cancelled."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
                >
                  Confirm &amp; Reverse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
