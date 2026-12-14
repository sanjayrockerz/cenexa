"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useState, useEffect, useMemo, useRef } from "react";
import { RotateCcw, Plus, FileText, Download, Search, AlertCircle } from "lucide-react";
import {
  RefundEntity,
  InvoiceEntity,
  PaymentEntity,
  AdvanceOrderEntity,
  formatPaise,
  rupeesToPaise,
} from "@/types/admin";
import { getRefundPage, getRefundsForExport, createRefund, createAdvanceRefund, reversePaymentEntry } from "@/lib/data/refunds";
import { getInvoices } from "@/lib/data/invoices";
import { getPayments } from "@/lib/data/payments";
import { getAdvanceOrders } from "@/lib/data/advances";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS, paymentMethodLabel, type NewPaymentMethod } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { clearPersistentRequestKey, getPersistentRequestKey } from "@/lib/admin-controls/request-key";

const REFUND_METHOD_OPTIONS = [...PAYMENT_METHOD_OPTIONS, { value: "CREDIT_NOTE", label: "Credit Note" }];

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<RefundEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const listRequest = useRef(0);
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
  const [refundMode, setRefundMode] = useState<"CREDIT_NOTE" | NewPaymentMethod>("CREDIT_NOTE");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dateRangeResult = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: fromDate, to: toDate }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, fromDate, toDate]);
  const fetchRefunds = async () => {
    const request = ++listRequest.current;
    if (dateRangeResult.error) { setListError(dateRangeResult.error); setListLoading(false); return; }
    if (searchQuery !== debouncedSearch) { setListLoading(true); return; }
    setListLoading(true);
    try {
      const result = await getRefundPage({ division, customerId: customerFilter || undefined, status: statusFilter as "ALL" | "PROCESSED" | "CANCELLED", mode: modeFilter as "ALL" | "BANK_TRANSFER" | "CASH" | "CREDIT_NOTE", query: debouncedSearch, dateFrom: dateRangeResult.range.from, dateTo: dateRangeResult.range.to, page, limit: 20 });
      if (request !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setRefunds(result.refunds); setTotal(result.total); setTotalPages(result.totalPages); setListError("");
    } catch (error) { if (request === listRequest.current) setListError(error instanceof Error ? error.message : "Unable to load refunds."); }
    finally { if (request === listRequest.current) setListLoading(false); }
  };
  const loadLookups = async () => {
    const [invs, pays, advs] = await Promise.all([
      getInvoices({ division }),
      getPayments(division),
      getAdvanceOrders(division),
    ]);
    setInvoices(invs);
    setPayments(pays);
    setAdvances(advs);
    const paidInvs = invs.filter((i) => i.paidPaise > 0);
    if (paidInvs.length > 0 && !selectedInvoiceId) setSelectedInvoiceId(paidInvs[0].id);
    if (pays.length > 0 && !selectedPaymentId) setSelectedPaymentId(pays[0].id);
    if (advs.length > 0 && !selectedAdvanceId) setSelectedAdvanceId(advs[0].id);
  };
  const loadData = async () => { await Promise.all([loadLookups(), fetchRefunds()]); };

  useEffect(() => {
    void loadLookups();
  }, [division]);

  useAdminRefresh(loadData);

  useEffect(() => { const timer = window.setTimeout(() => setDebouncedSearch(searchQuery), 300); return () => window.clearTimeout(timer); }, [searchQuery]);
  useEffect(() => { void fetchRefunds(); return () => { listRequest.current += 1; }; }, [division, customerFilter, statusFilter, modeFilter, searchQuery, debouncedSearch, dateRangeResult, page]);

  const searchPending = searchQuery !== debouncedSearch;
  const filteredRefunds = listLoading || listError || searchPending ? [] : refunds;

  const totalRefundedPaise = filteredRefunds.filter((refund) => refund.status === "PROCESSED").reduce((acc, curr) => acc + curr.refundAmountPaise, 0);
  const exportRefunds = (format: ReportFormat) => { void (async () => {
    if (dateRangeResult.error) { setListError(dateRangeResult.error); return; }
    try {
      const rows = await getRefundsForExport({ division, customerId: customerFilter || undefined, status: statusFilter as "ALL" | "PROCESSED" | "CANCELLED", mode: modeFilter as "ALL" | "BANK_TRANSFER" | "CASH" | "CREDIT_NOTE", query: searchQuery, dateFrom: dateRangeResult.range.from, dateTo: dateRangeResult.range.to });
      await downloadReport("cenexa-refunds-filtered.csv", [["Refund Reference", "Date Processed", "Customer", "Invoice", "Status", "Refund Method", "Reason", "Amount (INR)"], ...rows.map((refund) => [refund.refundNumber, refund.processedAt, refund.customerName, refund.invoiceNumber, refund.status === "PROCESSED" ? "Processed" : "Cancelled", paymentMethodLabel(refund.refundMode), refund.reason, (refund.refundAmountPaise / 100)])], format);
    } catch (error) { setListError(error instanceof Error ? error.message : "Unable to export refunds."); }
  })(); };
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
          idempotencyKey: getPersistentRequestKey("cenexa:admin:pending-invoice-refund"),
        });
        clearPersistentRequestKey("cenexa:admin:pending-invoice-refund");
      } else if (actionMode === "ADVANCE_REFUND") {
        if (!selectedAdvanceId) throw new Error("Select an advance order.");
        await createAdvanceRefund({
          advanceOrderId: selectedAdvanceId,
          refundAmountPaise: amtPaise,
          refundMode,
          reason,
          idempotencyKey: getPersistentRequestKey("cenexa:admin:pending-advance-refund"),
        });
        clearPersistentRequestKey("cenexa:admin:pending-advance-refund");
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
          <div className="text-[11px] font-semibold text-slate-400">Processed refunds on this page</div>
          <div className="text-2xl font-bold font-mono text-rose-600 mt-1">{listLoading || listError || searchPending ? "—" : formatPaise(totalRefundedPaise)}</div>
          <div className="text-[10px] text-slate-400 mt-1">{listLoading || listError || searchPending ? "Loading refunds" : `${total} matching records across all pages`}</div>
        </div>

      </div>

      <AdminFilterToolbar
        search={searchQuery} onSearchChange={(value) => { if (value !== searchQuery) { listRequest.current += 1; setListLoading(true); } setSearchQuery(value); setPage(1); }} searchPlaceholder="Search refund, customer, invoice or reason…"
        datePreset={datePreset}
        onDatePresetChange={(preset) => { setDatePreset(preset); setPage(1); if (preset !== "CUSTOM") { const range = normalizeAdminDateRange(preset); setFromDate(range.from || ""); setToDate(range.to || ""); } }}
        dateFrom={fromDate} dateTo={toDate}
        onDateFromChange={(value) => { setFromDate(value); setDatePreset("CUSTOM"); setPage(1); }}
        onDateToChange={(value) => { setToDate(value); setDatePreset("CUSTOM"); setPage(1); }}
        customerId={customerFilter} onCustomerChange={(value) => { setCustomerFilter(value); setPage(1); }}
        division={division} onDivisionChange={(value) => { setDivision(value); setPage(1); }}
        status={statusFilter} statuses={[{ value: "PROCESSED", label: "Processed" }, { value: "CANCELLED", label: "Cancelled" }]} onStatusChange={(value) => { setStatusFilter(value); setPage(1); }}
        paymentMethod={modeFilter} paymentMethods={REFUND_METHOD_OPTIONS} onPaymentMethodChange={(value) => { setModeFilter(value); setPage(1); }}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setFromDate(""); setToDate(""); setCustomerFilter(""); setDivision("COMBINED"); setModeFilter("ALL"); setStatusFilter("ALL"); setPage(1); }}
        onExport={exportRefunds}
      />
      {listError && <p role="alert" className="text-xs font-medium text-rose-700">{listError}</p>}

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
                      {ref.businessDivision === "WEB_DEV" ? "Web Development" : "Digital Marketing"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{paymentMethodLabel(ref.refundMode)}{ref.status === "CANCELLED" ? " · Cancelled" : ""}</td>
                  <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{ref.reason}</td>
                  <td className="py-3 px-3 text-slate-500">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(new Date(ref.processedAt))}</td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">
                    -{formatPaise(ref.refundAmountPaise)}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {ref.status === "PROCESSED" ? (
                    <a
                      href={`/api/admin/refunds/${ref.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={12} /> PDF
                    </a>
                    ) : <span className="text-xs text-slate-500">Cancelled</span>}
                  </td>
                </tr>
              ))}
              {filteredRefunds.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">{listLoading || searchPending ? "Loading refunds…" : listError ? "Refunds could not be loaded." : "No refunds match the current filters."}</p>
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

      <div className="flex items-center justify-between text-xs text-slate-600"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || listLoading || searchPending} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || listLoading || searchPending} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>

      {/* Issue Refund / Reversal Modal */}
      {isModalOpen && (
        <AdminDialog open onClose={() => { if (!submitting) setIsModalOpen(false); }} size="medium" label="Process refund or reversal">
            <div className="admin-dialog__header">
              <h3 className="font-bold text-[#0B1F40] text-sm">Process Refund / Credit Note / Reversal</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} disabled={submitting} aria-label="Close refund form" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3 text-xs">
              {formError && (
                <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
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

              </div>
              <div className="admin-dialog__footer">
                <button type="button" onClick={() => setIsModalOpen(false)} disabled={submitting} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold disabled:opacity-50">
                  {submitting ? "Processing..." : "Confirm Adjustment"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}
    </div>
  );
}
