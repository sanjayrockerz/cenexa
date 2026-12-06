"use client";

import { useState, useEffect, useMemo } from "react";
import { RotateCcw, Plus, FileText, Download, Search, AlertCircle } from "lucide-react";
import {
  RefundEntity,
  InvoiceEntity,
  PaymentEntity,
  AdvanceOrderEntity,
  formatPaise,
  rupeesToPaise,
} from "@/types/admin";
import { getRefunds, createRefund, createAdvanceRefund, reversePaymentEntry } from "@/lib/data/refunds";
import { getInvoices } from "@/lib/data/invoices";
import { getPayments } from "@/lib/data/payments";
import { getAdvanceOrders } from "@/lib/data/advances";
import { NumericInput } from "@/components/ui/numeric-input";
import { orderPaymentMethods } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { buildCsv } from "@/lib/admin-controls/csv";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";

const REFUND_METHOD_OPTIONS = orderPaymentMethods([
  { value: "BANK_TRANSFER", label: "Bank Transfer / NEFT" },
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "CREDIT_NOTE", label: "Credit Note" },
]);

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<RefundEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [customerFilter, setCustomerFilter] = useState("");

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [actionMode, setActionMode] = useState<"INVOICE_REFUND" | "ADVANCE_REFUND" | "PAYMENT_REVERSAL">("INVOICE_REFUND");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [selectedPaymentId, setSelectedPaymentId] = useState("");
  const [selectedAdvanceId, setSelectedAdvanceId] = useState("");
  const [refundRupees, setRefundRupees] = useState(5000);
  const [refundMode, setRefundMode] = useState<"CREDIT_NOTE" | "BANK_TRANSFER" | "UPI" | "CASH" | "CARD">("CREDIT_NOTE");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    const [refs, invs, pays, advs] = await Promise.all([
      getRefunds(division),
      getInvoices({ division }),
      getPayments(division),
      getAdvanceOrders(division),
    ]);
    setRefunds(refs);
    setInvoices(invs);
    setPayments(pays);
    setAdvances(advs);
    const paidInvs = invs.filter((i) => i.paidPaise > 0);
    if (paidInvs.length > 0 && !selectedInvoiceId) setSelectedInvoiceId(paidInvs[0].id);
    if (pays.length > 0 && !selectedPaymentId) setSelectedPaymentId(pays[0].id);
    if (advs.length > 0 && !selectedAdvanceId) setSelectedAdvanceId(advs[0].id);
  };

  useEffect(() => {
    loadData();
  }, [division]);

  useAdminRefresh(loadData);

  const dateRangeResult = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: fromDate, to: toDate }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, fromDate, toDate]);

  const filteredRefunds = refunds.filter((r) => {
    if (dateRangeResult.error) return false;
    if (modeFilter !== "ALL" && r.refundMode !== modeFilter) return false;
    if (customerFilter && r.customerId !== customerFilter) return false;
    if (dateRangeResult.range.from && r.processedAt.slice(0, 10) < dateRangeResult.range.from) return false;
    if (dateRangeResult.range.to && r.processedAt.slice(0, 10) > dateRangeResult.range.to) return false;
    const dt = r.processedAt.slice(0, 10);
    if (fromDate && dt < fromDate) return false;
    if (toDate && dt > toDate) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !r.refundNumber.toLowerCase().includes(q) &&
        !r.invoiceNumber.toLowerCase().includes(q) &&
        !r.customerName.toLowerCase().includes(q) &&
        !r.reason.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const totalRefundedPaise = filteredRefunds.reduce((acc, curr) => acc + curr.refundAmountPaise, 0);
  const exportRefunds = () => {
    const csv = buildCsv([
      ["Refund Reference", "Date Processed", "Customer", "Invoice", "Refund Method", "Reason", "Amount (INR)"],
      ...filteredRefunds.map((refund) => [refund.refundNumber, refund.processedAt, refund.customerName, refund.invoiceNumber, refund.refundMode, refund.reason, (refund.refundAmountPaise / 100).toFixed(2)]),
    ]);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "cenexa-refunds-filtered.csv"; anchor.click(); URL.revokeObjectURL(url);
  };
  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId);
  const eligibleInvoicePayments = payments.filter((p) => p.invoiceId === selectedInvoiceId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    if (!reason || reason.trim().length < 3) {
      setFormError("Please provide a valid reason (min 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const amtPaise = rupeesToPaise(refundRupees);
      if (actionMode === "INVOICE_REFUND") {
        if (!selectedInvoiceId) throw new Error("Select an invoice.");
        if (selectedInvoice && amtPaise > selectedInvoice.paidPaise) {
          throw new Error(`Refund exceeds refundable collected amount (${formatPaise(selectedInvoice.paidPaise)}).`);
        }
        await createRefund({
          invoiceId: selectedInvoiceId,
          paymentId: selectedPaymentId || undefined,
          refundAmountPaise: amtPaise,
          refundMode,
          reason,
        });
      } else if (actionMode === "ADVANCE_REFUND") {
        if (!selectedAdvanceId) throw new Error("Select an advance order.");
        await createAdvanceRefund({
          advanceOrderId: selectedAdvanceId,
          refundAmountPaise: amtPaise,
          refundMode,
          reason,
        });
      } else {
        if (!selectedPaymentId) throw new Error("Select a payment to reverse.");
        await reversePaymentEntry({ paymentId: selectedPaymentId, reason });
      }
      setIsModalOpen(false);
      setReason("");
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <RotateCcw size={13} />
            <span>FINANCE / ADJUSTMENTS</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Refunds, Credit Notes &amp; Reversals</h1>
          <p className="text-xs text-slate-500 mt-1">
            Payment-linked invoice refunds, direct advance refunds, payment reversals, and Credit Note / Refund Voucher PDFs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10"
        >
          <Plus size={15} /> Issue Refund / Reversal
        </button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Filtered Refunds Issued</div>
          <div className="text-2xl font-bold font-mono text-rose-600 mt-1">{formatPaise(totalRefundedPaise)}</div>
          <div className="text-[10px] text-slate-400 mt-1">Net collections &amp; referral accruals adjusted</div>
        </div>

      </div>

      <AdminFilterToolbar
        search={searchQuery} onSearchChange={setSearchQuery} searchPlaceholder="Search refund, customer, invoice or reason…"
        datePreset={datePreset}
        onDatePresetChange={(preset) => { setDatePreset(preset); if (preset !== "CUSTOM") { const range = normalizeAdminDateRange(preset); setFromDate(range.from || ""); setToDate(range.to || ""); } }}
        dateFrom={fromDate} dateTo={toDate}
        onDateFromChange={(value) => { setFromDate(value); setDatePreset("CUSTOM"); }}
        onDateToChange={(value) => { setToDate(value); setDatePreset("CUSTOM"); }}
        customerId={customerFilter} onCustomerChange={setCustomerFilter}
        division={division} onDivisionChange={setDivision}
        paymentMethod={modeFilter} paymentMethods={REFUND_METHOD_OPTIONS} onPaymentMethodChange={setModeFilter}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setFromDate(""); setToDate(""); setCustomerFilter(""); setDivision("COMBINED"); setModeFilter("ALL"); }}
        onExport={exportRefunds}
      />
      {dateRangeResult.error && <p role="alert" className="text-xs font-medium text-rose-700">{dateRangeResult.error}</p>}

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
                <th className="py-2.5 px-3 text-center">Document</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRefunds.map((ref) => (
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
                    <a
                      href={`/api/admin/refunds/${ref.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={12} /> PDF
                    </a>
                  </td>
                </tr>
              ))}
              {filteredRefunds.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">No refunds or credit notes recorded yet.</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Issue First Refund
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Issue Refund / Reversal Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h3 className="font-bold text-[#0B1F40] text-sm">Process Refund / Credit Note / Reversal</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-xs font-bold">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertCircle size={14} className="flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Operation Type</label>
                <select
                  value={actionMode}
                  onChange={(e) => setActionMode(e.target.value as typeof actionMode)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white font-semibold"
                >
                  <option value="INVOICE_REFUND">Invoice Refund / Credit Note</option>
                  <option value="ADVANCE_REFUND">Direct Advance-Order Refund</option>
                  <option value="PAYMENT_REVERSAL">Payment Reversal (Erroneous Entry)</option>
                </select>
              </div>

              {actionMode === "INVOICE_REFUND" && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Target Invoice</label>
                    <select
                      value={selectedInvoiceId}
                      onChange={(e) => {
                        setSelectedInvoiceId(e.target.value);
                        setSelectedPaymentId("");
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                      required
                    >
                      <option value="">Select invoice...</option>
                      {invoices.filter((i) => i.paidPaise > 0).map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoiceNumber} — {inv.customerName} (Collected: {formatPaise(inv.paidPaise)})
                        </option>
                      ))}
                    </select>
                    {selectedInvoice && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Max Refundable: <strong>{formatPaise(selectedInvoice.paidPaise)}</strong>
                      </p>
                    )}
                  </div>

                  {eligibleInvoicePayments.length > 0 && (
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Original Payment (Optional Link)</label>
                      <select
                        value={selectedPaymentId}
                        onChange={(e) => setSelectedPaymentId(e.target.value)}
                        className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="">Any invoice receipts</option>
                        {eligibleInvoicePayments.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.paymentNumber} — {formatPaise(p.amountPaise)} ({p.paymentMode})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              {actionMode === "ADVANCE_REFUND" && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Advance Order</label>
                  <select
                    value={selectedAdvanceId}
                    onChange={(e) => setSelectedAdvanceId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    required
                  >
                    <option value="">Select advance order...</option>
                    {advances.filter((a) => a.receivedPaise > 0).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.advanceNumber} — {a.customerName} (Received: {formatPaise(a.receivedPaise)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {actionMode === "PAYMENT_REVERSAL" && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Erroneous Payment to Reverse</label>
                  <select
                    value={selectedPaymentId}
                    onChange={(e) => setSelectedPaymentId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    required
                  >
                    <option value="">Select payment...</option>
                    {payments.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.paymentNumber} — {p.customerName} ({formatPaise(p.amountPaise)} · {p.paymentDate})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {actionMode !== "PAYMENT_REVERSAL" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Refund Amount (₹)</label>
                    <NumericInput
                      min={1}
                      max={selectedInvoice && actionMode === "INVOICE_REFUND" ? selectedInvoice.paidPaise / 100 : undefined}
                      value={refundRupees}
                      onValueChange={setRefundRupees}
                      className="w-full p-2.5 rounded-lg border border-slate-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Refund Mode</label>
                    <select
                      value={refundMode}
                      onChange={(e) => setRefundMode(e.target.value as typeof refundMode)}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {REFUND_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Reason / Audit Note</label>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Scope reduction, duplicate billing, or erroneous receipt"
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold disabled:opacity-50">
                  {submitting ? "Processing..." : "Confirm Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
