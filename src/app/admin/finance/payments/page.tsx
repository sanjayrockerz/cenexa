"use client";

import { useState, useEffect, useRef } from "react";
import { CreditCard, Plus, ArrowDownLeft } from "lucide-react";
import { PaymentEntity, CustomerEntity, InvoiceEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import { getPayments, recordPayment, RecordPaymentInput } from "@/lib/data/payments";
import { getCustomers } from "@/lib/data/customers";
import { getInvoices } from "@/lib/data/invoices";
import { NumericInput } from "@/components/ui/numeric-input";
import Link from "next/link";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Record Payment Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [payDivision, setPayDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [amountRupees, setAmountRupees] = useState(25000);
  const [payMode, setPayMode] = useState<"BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE">("UPI_QR");
  const [allocationType, setAllocationType] = useState<
    "DIRECT_INVOICE" | "ADVANCE_DEPOSIT" | "ADVANCE_SETTLEMENT" | "CREDIT_INSTALLMENT" | "EMI_INSTALLMENT"
  >("DIRECT_INVOICE");
  const [refNote, setRefNote] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const recordRequestKey = useRef<string | null>(null);

  const loadData = async () => {
    const [pays, custs, invs] = await Promise.all([getPayments(division), getCustomers(), getInvoices({ division })]);
    setPayments(pays);
    setCustomers(custs.customers);
    setInvoices(invs.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED"));
    const requestedCustomerId = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("customerId")
      : null;
    if (requestedCustomerId && custs.customers.some((customer) => customer.id === requestedCustomerId)) {
      setCustomerId(requestedCustomerId);
    } else if (custs.customers.length > 0 && !customerId) {
      setCustomerId(custs.customers[0].id);
    }
  };

  useEffect(() => {
    loadData();
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qCus = sp.get("customerId");
      const qInvoice = sp.get("invoiceId");
      if (qCus) {
        setCustomerId(qCus);
        setIsModalOpen(true);
      }
      if (qInvoice) {
        setInvoiceId(qInvoice);
        setAllocationType("DIRECT_INVOICE");
        setIsModalOpen(true);
      }
    }
  }, [division]);

  const customerInvoices = invoices.filter(
    (invoice) => invoice.customerId === customerId && invoice.balancePaise > 0
  );

  const filtered = payments.filter((p) => {
    if (methodFilter !== "ALL" && p.paymentMode !== methodFilter) return false;
    if (search && !`${p.paymentNumber} ${p.customerName || ""} ${p.referenceNote || ""} ${p.invoiceNumber || ""} ${p.advanceNumber || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (
      search &&
      !p.paymentNumber.toLowerCase().includes(search.toLowerCase()) &&
      !p.customerName?.toLowerCase().includes(search.toLowerCase()) &&
      !p.referenceNote?.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const totalCollectedPaise = filtered.reduce((acc, curr) => acc + curr.amountPaise, 0);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || isRecording) return;
    setIsRecording(true);

    const payload: RecordPaymentInput = {
      customerId,
      invoiceId: invoiceId || undefined,
      businessDivision: payDivision,
      amountPaise: rupeesToPaise(amountRupees),
      paymentMode: payMode,
      paymentDate: new Date().toISOString().split("T")[0],
      referenceNote: refNote,
      allocationType,
      idempotencyKey: recordRequestKey.current || (recordRequestKey.current = crypto.randomUUID()),
    };

    try {
      await recordPayment({
        ...payload,
        allocationType: invoiceId ? "DIRECT_INVOICE" : allocationType,
      });
      recordRequestKey.current = null;
      setIsModalOpen(false);
      await loadData();
    } finally {
      setIsRecording(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <CreditCard size={13} />
            <span>FINANCE / PAYMENTS</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Payments &amp; Collections Ledger</h1>
          <p className="text-xs text-slate-500 mt-1">
            Single unified ledger for all cash, card, UPI, bank transfer and cheque collections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Record Payment
        </button>
      </div>

      {/* KPI & Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Collections Recorded</div>
          <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
            {formatPaise(totalCollectedPaise)}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">{filtered.length} transactions in view</div>
        </div>

        {/* Division switch */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Business Division</div>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold w-full">
            <button
              type="button"
              onClick={() => setDivision("COMBINED")}
              className={`flex-1 py-1 rounded-md text-center ${division === "COMBINED" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setDivision("WEB_DEV")}
              className={`flex-1 py-1 rounded-md text-center ${division === "WEB_DEV" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Web Dev
            </button>
            <button
              type="button"
              onClick={() => setDivision("DIGITAL_MKT")}
              className={`flex-1 py-1 rounded-md text-center ${division === "DIGITAL_MKT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
            >
              Digital Mkt
            </button>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <label htmlFor="payment-ledger-search" className="text-[11px] font-semibold text-slate-400 mb-2">Find receipt or linked record</label>
          <input id="payment-ledger-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Receipt, customer, invoice, advance or reference" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-blue-300" />
        </div>

        {/* Payment mode filter */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Payment Mode</div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
          >
            <option value="ALL">All Payment Modes</option>
            <option value="UPI_QR">UPI / QR</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="CHEQUE">Cheque</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/50 text-slate-400 font-semibold text-[11px] border-b border-slate-100">
              <tr>
                <th className="py-2.5 px-3">Receipt No.</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Allocation</th>
                <th className="py-2.5 px-3">Linked record</th>
                <th className="py-2.5 px-3">Reference / Txn Note</th>
                <th className="py-2.5 px-3 text-right">Amount Received</th>
                <th className="py-2.5 px-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center space-y-3">
                    <p className="text-slate-500 font-medium">No payments recorded yet.</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        <Plus size={14} /> Record First Payment
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
              filtered.map((pay) => (
                <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-[#124BFF] flex items-center gap-1.5">
                    <ArrowDownLeft size={13} className="text-emerald-500" /> {pay.paymentNumber}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900"><Link className="hover:text-[#124BFF] hover:underline" href={`/admin/customers/${pay.customerId}`}>{pay.customerName}</Link></td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                      {pay.businessDivision.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-500">{pay.paymentDate}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[10px] font-bold text-blue-700">
                      {pay.paymentMode.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-medium">
                      {pay.allocationType.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-semibold">
                    {pay.invoiceId && pay.invoiceNumber ? <Link className="text-[#124BFF] hover:underline" href={`/admin/finance/invoices?invoiceId=${encodeURIComponent(pay.invoiceId)}`}>Invoice {pay.invoiceNumber}</Link>
                      : pay.advanceId && pay.advanceNumber ? <Link className="text-[#124BFF] hover:underline" href={`/admin/finance/advances?advanceId=${encodeURIComponent(pay.advanceId)}`}>Advance {pay.advanceNumber}</Link>
                      : <span className="text-slate-400">Unallocated payment</span>}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                    {pay.referenceNote || "Direct Collection"}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600">
                    {formatPaise(pay.amountPaise)}
                  </td>
                  <td className="py-3 px-3 text-right"><a href={`/api/admin/payments/${encodeURIComponent(pay.id)}/receipt`} target="_blank" rel="noreferrer" className="font-semibold text-[#124BFF] hover:underline">Download receipt</a></td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">Record Payment Collection</h2>
            <form onSubmit={handleRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Customer</label>
                <select
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setInvoiceId("");
                  }}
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Invoice (optional)</label>
                <select
                  value={invoiceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setInvoiceId(nextId);
                    const invoice = customerInvoices.find((item) => item.id === nextId);
                    if (invoice) {
                      setAmountRupees(invoice.balancePaise / 100);
                      setAllocationType("DIRECT_INVOICE");
                    }
                  }}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">On account / choose allocation type</option>
                  {customerInvoices.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} — outstanding {formatPaise(invoice.balancePaise)}
                    </option>
                  ))}
                </select>
                {invoiceId && (
                  <p className="text-[10px] text-blue-700 mt-1">This collection will be allocated directly to the selected invoice.</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Division</label>
                  <select
                    value={payDivision}
                    onChange={(e) => setPayDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Amount (₹)</label>
                  <NumericInput
                    min={1}
                    value={amountRupees}
                    onValueChange={setAmountRupees}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Payment Mode</label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value as PaymentEntity["paymentMode"])}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="UPI_QR">UPI / QR</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Allocation Type</label>
                  <select
                    value={allocationType}
                    onChange={(e) => setAllocationType(e.target.value as PaymentEntity["allocationType"])}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="DIRECT_INVOICE">Direct Invoice</option>
                    <option value="ADVANCE_DEPOSIT">Advance Deposit</option>
                    <option value="ADVANCE_SETTLEMENT">Advance Settlement</option>
                    <option value="CREDIT_INSTALLMENT">Credit Installment</option>
                    <option value="EMI_INSTALLMENT">EMI Installment</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Reference / Note</label>
                <input
                  type="text"
                  placeholder="e.g. NEFT Reference or Cheque number"
                  value={refNote}
                  onChange={(e) => setRefNote(e.target.value)}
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
                  disabled={isRecording}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 rounded-lg"
                >
                  {isRecording ? "Recording..." : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
