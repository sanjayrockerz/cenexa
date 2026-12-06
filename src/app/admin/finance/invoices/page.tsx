"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileText,
  Printer,
  Download,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  Receipt,
  XCircle,
  Send,
  Copy,
  Pencil,
} from "lucide-react";
import { InvoiceEntity, CustomerEntity, ServiceEntity, AdvanceOrderEntity, formatPaise } from "@/types/admin";
import {
  getInvoices,
  createInvoice,
  cancelInvoice,
  issueDraftInvoice,
  duplicateInvoiceToDraft,
  CreateInvoiceInput,
} from "@/lib/data/invoices";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getAdvanceOrders } from "@/lib/data/advances";
import { CreateInvoiceModal } from "@/components/admin/billing/create-invoice-modal";
import { InvoicePrintModal } from "@/components/admin/billing/invoice-print-modal";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [gstFilter, setGstFilter] = useState<"ALL" | "GST" | "NON_GST">("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [paymentModeFilter, setPaymentModeFilter] = useState("ALL");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minAmountRupees, setMinAmountRupees] = useState("");
  const [maxAmountRupees, setMaxAmountRupees] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceEntity | null>(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const invData = await getInvoices({
          division,
          gstFilter,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          invoiceType: typeFilter !== "ALL" ? typeFilter : undefined,
          paymentMode: paymentModeFilter !== "ALL" ? paymentModeFilter : undefined,
          customerId: customerFilter !== "ALL" ? customerFilter : undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          minAmountPaise: minAmountRupees ? Math.round(Number(minAmountRupees) * 100) : undefined,
          maxAmountPaise: maxAmountRupees ? Math.round(Number(maxAmountRupees) * 100) : undefined,
          search: searchQuery || undefined,
        });
      setInvoices(invData);
      const requestedInvoiceId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("invoiceId") : null;
      if (requestedInvoiceId && invData.some((invoice) => invoice.id === requestedInvoiceId)) setExpandedInvoiceId(requestedInvoiceId);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([getCustomers(), getServices(), getAdvanceOrders()]).then(([customerData, serviceData, advanceData]) => {
      setCustomers(customerData.customers);
      setServices(serviceData);
      setAdvances(advanceData);
    }).catch((error) => console.error("Invoice reference data failed to load", error));
  }, []);

  useEffect(() => {
    loadData();
  }, [division, gstFilter, statusFilter, typeFilter, paymentModeFilter, customerFilter, dateFrom, dateTo, minAmountRupees, maxAmountRupees, searchQuery]);

  const handleExportCsv = () => {
    const sanitize = (v: unknown) => {
      const s = String(v ?? "");
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ["Invoice No", "Issue Date", "Due Date", "Customer", "Division", "Type", "GST", "Total (INR)", "Paid (INR)", "Balance (INR)", "Status", "Payment Mode"];
    const rows = invoices.map((i) => [
      i.invoiceNumber,
      i.issueDate,
      i.dueDate,
      i.customerName || "",
      i.businessDivision,
      i.invoiceType,
      i.gstEnabled ? "GST" : "NON_GST",
      (i.totalPaise / 100).toFixed(2),
      (i.paidPaise / 100).toFixed(2),
      (i.balancePaise / 100).toFixed(2),
      i.status,
      i.paymentMode || "",
    ]);
    const csv = [header, ...rows].map((r) => r.map(sanitize).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cenexa-invoices-${division.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSuccess = async (input: CreateInvoiceInput) => {
    await createInvoice(input);
    await loadData();
  };

  // Metrics
  const totalBilledPaise = invoices.reduce((acc, curr) => acc + curr.totalPaise, 0);
  const totalPaidPaise = invoices.reduce((acc, curr) => acc + curr.paidPaise, 0);
  const totalBalancePaise = invoices.reduce((acc, curr) => acc + curr.balancePaise, 0);
  const totalTaxPaise = invoices.reduce((acc, curr) => acc + curr.totalTaxPaise, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <Receipt size={13} />
            <span>FINANCE / BILLING</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Billing &amp; Invoices</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tax Invoices, Advance Invoices and Credit schedules with GST breakup and multi-timeline line items.
          </p>
        </div>

        <Link
          href="/admin/finance/invoices/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Create Invoice
        </Link>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Invoiced</div>
          <div className="text-xl font-bold font-mono text-[#0B1F40] mt-1">{formatPaise(totalBilledPaise)}</div>
          <div className="text-[10px] text-emerald-600 font-bold mt-1">● Live from repository</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Collections</div>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{formatPaise(totalPaidPaise)}</div>
          <div className="text-[10px] text-slate-400 font-medium mt-1">Realized payments</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Outstanding Receivables</div>
          <div className="text-xl font-bold font-mono text-rose-600 mt-1">{formatPaise(totalBalancePaise)}</div>
          <div className="text-[10px] text-rose-500 font-medium mt-1">Pending settlement</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">GST Collected</div>
          <div className="text-xl font-bold font-mono text-indigo-600 mt-1">{formatPaise(totalTaxPaise)}</div>
          <div className="text-[10px] text-slate-400 font-medium mt-1">CGST / SGST / IGST</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Business Division Switch */}
        <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDivision("COMBINED")}
            className={`px-3 py-1.5 rounded-md transition-all ${division === "COMBINED" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
              }`}
          >
            Combined
          </button>
          <button
            type="button"
            onClick={() => setDivision("WEB_DEV")}
            className={`px-3 py-1.5 rounded-md transition-all ${division === "WEB_DEV" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
              }`}
          >
            Web Dev
          </button>
          <button
            type="button"
            onClick={() => setDivision("DIGITAL_MKT")}
            className={`px-3 py-1.5 rounded-md transition-all ${division === "DIGITAL_MKT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
              }`}
          >
            Digital Mkt
          </button>
        </div>

        {/* Other Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* GST Filter */}
          <select
            value={gstFilter}
            onChange={(e) => setGstFilter(e.target.value as "ALL" | "GST" | "NON_GST")}
            className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          >
            <option value="ALL">All Tax Regimes</option>
            <option value="GST">GST Registered</option>
            <option value="NON_GST">Non-GST Only</option>
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          >
            <option value="ALL">All Invoice Types</option>
            <option value="TAX_INVOICE">Tax Invoice</option>
            <option value="ADVANCE_INVOICE">Advance Invoice</option>
            <option value="CREDIT">Credit</option>
            <option value="EMI">EMI</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PAID">Paid</option>
            <option value="PART_PAID">Part Paid</option>
            <option value="PENDING">Pending</option>
            <option value="OVERDUE">Overdue</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            value={paymentModeFilter}
            onChange={(e) => setPaymentModeFilter(e.target.value)}
            aria-label="Filter by payment mode"
            className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          >
            <option value="ALL">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="UPI_QR">UPI / QR</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
            <option value="CREDIT">Credit</option>
          </select>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            aria-label="Filter by customer"
            className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200 max-w-[160px]"
          >
            <option value="ALL">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.companyName}</option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="text-xs px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          />
          <input
            type="date"
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="text-xs px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          />
          <input
            type="number"
            placeholder="Min ₹"
            value={minAmountRupees}
            onChange={(e) => setMinAmountRupees(e.target.value)}
            className="w-20 text-xs px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          />
          <input
            type="number"
            placeholder="Max ₹"
            value={maxAmountRupees}
            onChange={(e) => setMaxAmountRupees(e.target.value)}
            className="w-20 text-xs px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="text-xs px-2.5 py-1.5 bg-[#0B1F40] text-white rounded-lg font-semibold inline-flex items-center gap-1"
          >
            <Download size={12} /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="text-xs px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold inline-flex items-center gap-1"
          >
            <Printer size={12} /> Print
          </button>

          {/* Search Box */}
          <div className="relative min-w-[200px]">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search invoice no, client..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
            />
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                <th className="py-3 px-3 w-8"></th>
                <th className="py-3 px-3">Invoice No.</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Timeline</th>
                <th className="py-3 px-3">Issue / Due</th>
                <th className="py-3 px-3 text-right">Subtotal</th>
                <th className="py-3 px-3 text-right">GST</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3 text-right">Balance</th>
                <th className="py-3 px-3 text-right">Status</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">No invoices found matching current filters.</p>
                    <div>
                      <Link
                        href="/admin/finance/invoices/new"
                        className="inline-block px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Create First Invoice
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const isExpanded = expandedInvoiceId === inv.id;
                  return (
                    <>
                      <tr
                        key={inv.id}
                        className={`hover:bg-slate-50/70 transition-colors ${isExpanded ? "bg-blue-50/30" : ""
                          }`}
                      >
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                            className="p-1 rounded text-slate-400 hover:text-slate-700"
                            title="Expand line items"
                          >
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-[#124BFF] flex items-center gap-1.5">
                          <FileText size={13} /> {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{inv.customerName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {inv.customerGstin || "Non-GST"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {inv.invoiceType.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {inv.items[0]?.billingTimeline.replace("_", " ") || "Mixed"}
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          <div>{inv.issueDate}</div>
                          <div className="text-[10px] text-slate-400">Due: {inv.dueDate}</div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-600 font-mono">
                          {formatPaise(inv.subtotalPaise)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-slate-500 font-mono">
                          {inv.gstEnabled ? formatPaise(inv.totalTaxPaise) : "₹0"}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#0B1F40] tabular-nums font-mono">
                          {formatPaise(inv.totalPaise)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold tabular-nums font-mono">
                          {inv.balancePaise > 0 ? (
                            <span className="text-rose-600">{formatPaise(inv.balancePaise)}</span>
                          ) : (
                            <span className="text-emerald-600">₹0</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${inv.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : inv.status === "PART_PAID"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : inv.status === "PENDING"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <a
                              href={`/api/admin/invoices/${inv.id}/pdf`}
                              download={`Invoice-${inv.invoiceNumber}.pdf`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#124BFF] hover:bg-blue-50 transition-colors"
                              title="Download Official A4 PDF"
                            >
                              <Download size={14} />
                            </a>
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="Print / View Invoice"
                            >
                              <Printer size={14} />
                            </button>
                            {inv.status === "DRAFT" && (
                              <>
                                <Link
                                  href={`/admin/finance/invoices/new?draftId=${inv.id}`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#124BFF] hover:bg-blue-50 transition-colors"
                                  title="Edit Draft Invoice"
                                >
                                  <Pencil size={14} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm(`Issue draft invoice ${inv.invoiceNumber}?`)) return;
                                    try {
                                      await issueDraftInvoice(inv.id);
                                      await loadData();
                                    } catch (err) {
                                      window.alert(err instanceof Error ? err.message : "Failed to issue draft.");
                                    }
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                                  title="Issue Draft Invoice"
                                >
                                  <Send size={14} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await duplicateInvoiceToDraft(inv.id);
                                  await loadData();
                                } catch (err) {
                                  window.alert(err instanceof Error ? err.message : "Failed to duplicate invoice.");
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#124BFF] hover:bg-blue-50 transition-colors"
                              title="Duplicate into Draft"
                            >
                              <Copy size={14} />
                            </button>
                            {inv.paidPaise === 0 && inv.status !== "CANCELLED" && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`Cancel unpaid invoice ${inv.invoiceNumber}? Linked billing occurrences will be released.`)) return;
                                  try {
                                    await cancelInvoice(inv.id);
                                    await loadData();
                                  } catch (err) {
                                    window.alert(err instanceof Error ? err.message : "Failed to cancel invoice.");
                                  }
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Cancel Unpaid Invoice"
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Line Items Detail Row */}
                      {isExpanded && (
                        <tr key={`${inv.id}-exp`} className="bg-slate-50/70 border-b border-slate-100">
                          <td colSpan={12} className="p-4 pl-12">
                            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                              <div className="text-xs font-bold text-slate-700 flex justify-between">
                                <span>Line Items Breakup</span>
                                <span className="font-normal text-slate-500">
                                  Settlement Mode:{" "}
                                  <strong className="text-slate-800">{inv.paymentMode || "Standard"}</strong>
                                </span>
                              </div>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="text-slate-400 border-b border-slate-100 text-[10px] font-semibold">
                                    <th className="py-1 text-left">Description</th>
                                    <th className="py-1 text-center">Timeline</th>
                                    <th className="py-1 text-right">Rate</th>
                                    <th className="py-1 text-center">Qty</th>
                                    <th className="py-1 text-right">Amount</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {inv.items.map((itm) => (
                                    <tr key={itm.id}>
                                      <td className="py-2 text-slate-800 font-medium">{itm.description}</td>
                                      <td className="py-2 text-center text-slate-500">
                                        {itm.billingTimeline.replace("_", " ")}
                                      </td>
                                      <td className="py-2 text-right font-mono text-slate-600">
                                        {formatPaise(itm.ratePaise)}
                                      </td>
                                      <td className="py-2 text-center font-mono">{itm.quantity}</td>
                                      <td className="py-2 text-right font-mono font-bold text-slate-900">
                                        {formatPaise(itm.amountPaise)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>

                              {inv.splitDetails && inv.splitDetails.length > 0 && (
                                <div className="mt-2 pt-2 border-t border-slate-100 text-xs">
                                  <span className="font-semibold text-slate-700">Split Collections: </span>
                                  {inv.splitDetails.map((s, idx) => (
                                    <span key={idx} className="mr-3 font-mono text-slate-600">
                                      {s.mode}: {formatPaise(s.amountPaise)}{" "}
                                      {s.reference && `(${s.reference})`}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <CreateInvoiceModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        customers={customers}
        services={services}
        advances={advances}
        onSuccess={handleCreateSuccess}
      />

      <InvoicePrintModal invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />
    </div>
  );
}
