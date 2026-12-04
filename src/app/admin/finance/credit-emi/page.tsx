"use client";

import { useState, useEffect } from "react";
import { PiggyBank, Plus, FileText, Download, CheckCircle2, Pencil } from "lucide-react";
import { InvoiceEntity, EmiPlanEntity, CustomerEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import { getInvoices, recordInvoicePartPayment } from "@/lib/data/invoices";
import {
  getEmiPlans,
  createEmiPlan,
  getCreditAgingReport,
  generateEmiInstalmentInvoice,
  recordEmiInstalmentCollection,
  amendEmiSchedule,
  settleEmiEarly,
  CreditAgingReport,
  CreateEmiPlanInput,
} from "@/lib/data/credit-emi";
import { getCustomers } from "@/lib/data/customers";

export default function CreditEmiPage() {
  const [activeTab, setActiveTab] = useState<"CREDIT" | "EMI">("CREDIT");
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");

  // Credit State
  const [creditInvoices, setCreditInvoices] = useState<InvoiceEntity[]>([]);
  const [agingReport, setAgingReport] = useState<CreditAgingReport | null>(null);

  // EMI State
  const [emiPlans, setEmiPlans] = useState<EmiPlanEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);

  // Part Payment Modal
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceEntity | null>(null);
  const [payRupees, setPayRupees] = useState(10000);
  const [payMode, setPayMode] = useState<"BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE">("UPI_QR");
  const [payReference, setPayReference] = useState("");
  const [editingEmi, setEditingEmi] = useState<EmiPlanEntity | null>(null);
  const [emiAmendReason, setEmiAmendReason] = useState("");
  const [emiAmendRows, setEmiAmendRows] = useState<{ instalmentId: string; instalmentNumber: number; dueDate: string; amountRupees: number }[]>([]);
  const [emiError, setEmiError] = useState<string | null>(null);

  // EMI Plan Modal
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [emiCustomerId, setEmiCustomerId] = useState("");
  const [emiDivision, setEmiDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [emiPrincipalRupees, setEmiPrincipalRupees] = useState(60000);
  const [emiDownPaymentRupees, setEmiDownPaymentRupees] = useState(15000);
  const [emiChargeType, setEmiChargeType] = useState<"FLAT_RUPEE" | "PERCENTAGE">("PERCENTAGE");
  const [emiChargeValue, setEmiChargeValue] = useState(5);
  const [emiMonths, setEmiMonths] = useState(3);
  const [emiStartDate, setEmiStartDate] = useState(new Date().toISOString().split("T")[0]);

  const loadData = async () => {
    const [invs, emiList, cusList, aging] = await Promise.all([
      getInvoices({ division }),
      getEmiPlans(division),
      getCustomers(),
      getCreditAgingReport(division),
    ]);

    setCreditInvoices(invs.filter((i) => i.balancePaise > 0));
    setEmiPlans(emiList);
    setCustomers(cusList.customers);
    setAgingReport(aging);

    if (cusList.customers.length > 0 && !emiCustomerId) {
      setEmiCustomerId(cusList.customers[0].id);
    }
  };

  useEffect(() => {
    loadData();
  }, [division]);

  const handleRecordPartPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    await recordInvoicePartPayment(
      selectedInvoice.id,
      rupeesToPaise(payRupees),
      payMode,
      payReference
    );
    setSelectedInvoice(null);
    await loadData();
  };

  const handleCreateEmi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emiCustomerId) return;

    const payload: CreateEmiPlanInput = {
      customerId: emiCustomerId,
      businessDivision: emiDivision,
      totalPrincipalPaise: rupeesToPaise(emiPrincipalRupees),
      downPaymentPaise: rupeesToPaise(emiDownPaymentRupees),
      chargeType: emiChargeType,
      chargeValue: emiChargeValue,
      durationMonths: emiMonths,
      startDate: emiStartDate,
    };

    await createEmiPlan(payload);
    setIsEmiModalOpen(false);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <PiggyBank size={13} />
            <span>FINANCE / RECEIVABLES</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Credit Tracking &amp; EMI Schedules</h1>
          <p className="text-xs text-slate-500 mt-1">
            Track customer credit, ageing buckets, part-payments on the same invoice, and monthly EMI schedules.
          </p>
        </div>

        <div className="flex gap-2">
          {activeTab === "EMI" && (
            <button
              type="button"
              onClick={() => setIsEmiModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
            >
              <Plus size={15} /> Create EMI Plan
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("CREDIT")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "CREDIT"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            Credit Invoices &amp; Ageing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("EMI")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "EMI"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            EMI Plans &amp; Schedules
          </button>
        </div>

        {/* Division Switch */}
        <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDivision("COMBINED")}
            className={`px-3 py-1 rounded-md ${
              division === "COMBINED" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            }`}
          >
            Combined
          </button>
          <button
            type="button"
            onClick={() => setDivision("WEB_DEV")}
            className={`px-3 py-1 rounded-md ${
              division === "WEB_DEV" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            }`}
          >
            Web Dev
          </button>
          <button
            type="button"
            onClick={() => setDivision("DIGITAL_MKT")}
            className={`px-3 py-1 rounded-md ${
              division === "DIGITAL_MKT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            }`}
          >
            Digital Mkt
          </button>
        </div>
      </div>

      {activeTab === "CREDIT" ? (
        <div className="space-y-6">
          {/* Ageing Buckets Cards */}
          {agingReport && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
                <div className="text-[11px] font-semibold text-slate-400">0 - 30 Days</div>
                <div className="text-lg font-bold font-mono text-[#0B1F40] mt-1">
                  {formatPaise(agingReport.bucket0to30Paise)}
                </div>
                <div className="text-[10px] text-emerald-600 font-semibold mt-1">Low risk receivables</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-blue-500">
                <div className="text-[11px] font-semibold text-slate-400">31 - 60 Days</div>
                <div className="text-lg font-bold font-mono text-[#0B1F40] mt-1">
                  {formatPaise(agingReport.bucket31to60Paise)}
                </div>
                <div className="text-[10px] text-blue-600 font-semibold mt-1">Due follow-up</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-amber-500">
                <div className="text-[11px] font-semibold text-slate-400">61 - 90 Days</div>
                <div className="text-lg font-bold font-mono text-amber-600 mt-1">
                  {formatPaise(agingReport.bucket61to90Paise)}
                </div>
                <div className="text-[10px] text-amber-600 font-semibold mt-1">Critical collection</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-rose-500">
                <div className="text-[11px] font-semibold text-slate-400">90+ Days</div>
                <div className="text-lg font-bold font-mono text-rose-600 mt-1">
                  {formatPaise(agingReport.bucket90PlusPaise)}
                </div>
                <div className="text-[10px] text-rose-600 font-semibold mt-1">Immediate action needed</div>
              </div>
            </div>
          )}

          {/* Credit Invoices Table */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 font-bold text-xs text-slate-700">
              Outstanding Credit Invoices ({creditInvoices.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/50 text-slate-400 font-semibold text-[11px] border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-3">Invoice No.</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3 text-right">Invoice Total</th>
                    <th className="py-2.5 px-3 text-right">Paid So Far</th>
                    <th className="py-2.5 px-3 text-right">Balance Due</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {creditInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{inv.invoiceNumber}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{inv.customerName}</td>
                      <td className="py-3 px-3 text-slate-500">{inv.dueDate}</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600">
                        {formatPaise(inv.totalPaise)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-600">
                        {formatPaise(inv.paidPaise)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">
                        {formatPaise(inv.balancePaise)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setPayRupees(inv.balancePaise / 100);
                          }}
                          className="px-3 py-1 bg-[#124BFF] hover:bg-blue-600 text-white rounded-lg font-bold text-[11px] transition-colors"
                        >
                          Record Part-Payment
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* EMI Plans Tab */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {emiPlans.map((emi) => (
              <div key={emi.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#124BFF]">{emi.emiNumber}</span>
                    <h3 className="font-bold text-slate-900 text-sm">{emi.customerName}</h3>
                    <span className="text-[11px] text-slate-400">
                      Duration: {emi.durationMonths} Months ({emi.status})
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Monthly Instalment</div>
                    <div className="text-base font-bold font-mono text-emerald-600">
                      {formatPaise(emi.monthlyInstalmentPaise)} / mo
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl text-center text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">Principal</div>
                    <div className="font-bold font-mono text-slate-800">{formatPaise(emi.totalPrincipalPaise)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">Down Payment</div>
                    <div className="font-bold font-mono text-slate-800">{formatPaise(emi.downPaymentPaise)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold">Total Payable</div>
                    <div className="font-bold font-mono text-[#0B1F40]">{formatPaise(emi.totalPayablePaise)}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-700">Monthly Schedule</div>
                  <div className="space-y-1">
                    {emi.instalments.map((inst) => (
                      <div
                        key={inst.id}
                        className="flex justify-between items-center text-xs p-2 bg-white rounded-lg border border-slate-100"
                      >
                        <span className="font-medium text-slate-700">
                          Instalment #{inst.instalmentNumber} (Due: {inst.dueDate})
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {formatPaise(inst.amountPaise)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              inst.status === "PAID"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {inst.status}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              const { invoiceId } = await generateEmiInstalmentInvoice(emi.id, inst.id, true);
                              window.open(`/api/admin/invoices/${invoiceId}/pdf`, "_blank");
                              await loadData();
                            }}
                            className="px-2 py-0.5 rounded border border-slate-200 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <FileText size={10} /> Invoice
                          </button>
                          {inst.status !== "PAID" && (
                            <button
                              type="button"
                              onClick={async () => {
                                await recordEmiInstalmentCollection({
                                  emiId: emi.id,
                                  instalmentId: inst.id,
                                  paymentMode: "BANK_TRANSFER",
                                });
                                await loadData();
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                            >
                              <CheckCircle2 size={10} /> Collect
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Consolidated Settlement Statement, Amend Schedule & Early Settlement Controls */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Actual Received: <strong>{formatPaise(emi.downPaymentPaise + emi.instalments.filter((i) => i.status === "PAID").reduce((s, i) => s + i.amountPaise, 0))}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {emi.status !== "COMPLETED" && !emi.instalments.every((i) => i.status === "PAID") && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmi(emi);
                            setEmiAmendReason("");
                            setEmiError(null);
                            setEmiAmendRows(
                              emi.instalments
                                .filter((i) => i.status !== "PAID")
                                .map((i) => ({
                                  instalmentId: i.id,
                                  instalmentNumber: i.instalmentNumber,
                                  dueDate: i.dueDate,
                                  amountRupees: i.amountPaise / 100,
                                }))
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <Pencil size={11} /> Amend Schedule
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Settle all remaining unpaid instalments for ${emi.emiNumber} via Bank Transfer?`)) return;
                            try {
                              await settleEmiEarly({ emiId: emi.id, paymentMode: "BANK_TRANSFER" });
                              await loadData();
                            } catch (err) {
                              window.alert(err instanceof Error ? err.message : "Early settlement failed.");
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                        >
                          <CheckCircle2 size={11} /> Early Settle
                        </button>
                      </>
                    )}
                    {emi.status === "COMPLETED" || emi.instalments.every((i) => i.status === "PAID") ? (
                      <a
                        href={`/api/admin/emi/${emi.id}/consolidated-pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#0B1F40] text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
                      >
                        <Download size={12} /> Final Consolidated Statement (PDF)
                      </a>
                    ) : (
                      <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium">
                        Final consolidated document — available after settlement
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Amend EMI Schedule Modal (P1.7) */}
      {editingEmi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Amend Future EMI Schedule — {editingEmi.emiNumber}</h2>
            {emiError && <div className="p-2 rounded bg-rose-50 text-xs text-rose-700 font-semibold">{emiError}</div>}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEmiError(null);
                try {
                  await amendEmiSchedule({
                    emiId: editingEmi.id,
                    reason: emiAmendReason,
                    updates: emiAmendRows.map((r) => ({
                      instalmentId: r.instalmentId,
                      dueDate: r.dueDate,
                      amountPaise: rupeesToPaise(r.amountRupees),
                    })),
                  });
                  setEditingEmi(null);
                  await loadData();
                } catch (err) {
                  setEmiError(err instanceof Error ? err.message : "Failed to amend EMI schedule.");
                }
              }}
              className="space-y-3 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Audit reason for schedule amendment *"
                value={emiAmendReason}
                onChange={(e) => setEmiAmendReason(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {emiAmendRows.map((row, idx) => (
                  <div key={row.instalmentId} className="flex items-center gap-2">
                    <span className="w-16 font-mono font-bold text-slate-600">#{row.instalmentNumber}</span>
                    <input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) =>
                        setEmiAmendRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, dueDate: e.target.value } : x))
                        )
                      }
                      className="flex-1 h-8 px-2 rounded border border-slate-200"
                    />
                    <input
                      type="number"
                      min="1"
                      value={row.amountRupees}
                      onChange={(e) =>
                        setEmiAmendRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, amountRupees: Number(e.target.value) } : x))
                        )
                      }
                      className="w-28 h-8 px-2 rounded border border-slate-200 font-mono text-right"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingEmi(null)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold">
                  Save Schedule Amendment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Part Payment Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">
              Record Part-Payment for {selectedInvoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500">
              Customer: <strong>{selectedInvoice.customerName}</strong> | Balance:{" "}
              <strong className="text-rose-600">{formatPaise(selectedInvoice.balancePaise)}</strong>
            </p>

            <form onSubmit={handleRecordPartPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Payment Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={payRupees}
                  onChange={(e) => setPayRupees(Number(e.target.value))}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Payment Mode</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as "BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE")}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="UPI_QR">UPI / QR Code</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Credit/Debit Card</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Txn Reference / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. UPI Ref #481920"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 rounded-lg"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create EMI Modal */}
      {isEmiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">Create New EMI Plan</h2>
            <form onSubmit={handleCreateEmi} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Customer</label>
                  <select
                    value={emiCustomerId}
                    onChange={(e) => setEmiCustomerId(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Division</label>
                  <select
                    value={emiDivision}
                    onChange={(e) => setEmiDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Total Principal (₹)</label>
                  <input
                    type="number"
                    value={emiPrincipalRupees}
                    onChange={(e) => setEmiPrincipalRupees(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Down Payment (₹)</label>
                  <input
                    type="number"
                    value={emiDownPaymentRupees}
                    onChange={(e) => setEmiDownPaymentRupees(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tenure (Months)</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={emiMonths}
                    onChange={(e) => setEmiMonths(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Charge Type</label>
                  <select
                    value={emiChargeType}
                    onChange={(e) => setEmiChargeType(e.target.value as "FLAT_RUPEE" | "PERCENTAGE")}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="PERCENTAGE">Percentage %</option>
                    <option value="FLAT_RUPEE">Flat ₹</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Charge Value</label>
                  <input
                    type="number"
                    value={emiChargeValue}
                    onChange={(e) => setEmiChargeValue(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
                <input
                  type="date"
                  value={emiStartDate}
                  onChange={(e) => setEmiStartDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEmiModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 rounded-lg"
                >
                  Generate Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
