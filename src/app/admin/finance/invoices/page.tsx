"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  FileText,
  Printer,
  Download,
  Plus,
  ChevronDown,
  ChevronRight,
  Receipt,
  XCircle,
  Send,
  Copy,
  Pencil,
  CircleDollarSign,
} from "lucide-react";
import { InvoiceEntity, CustomerEntity, ServiceEntity, AdvanceOrderEntity, formatPaise } from "@/types/admin";
import {
  getInvoicePage,
  getInvoicesForExport,
  type InvoiceListOptions,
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
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { PAYMENT_METHOD_OPTIONS, paymentMethodLabel } from "@/lib/admin-controls/payment-methods";
import { displayLabel } from "@/lib/admin-controls/display-labels";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { buildWhatsAppUrl, invoiceWhatsAppMessage } from "@/lib/admin-controls/whatsapp";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [linkedInvoiceId, setLinkedInvoiceId] = useState("");
  const listRequest = useRef(0);

  // Filters
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [gstFilter, setGstFilter] = useState<"ALL" | "GST" | "NON_GST">("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [paymentModeFilter, setPaymentModeFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minAmountRupees, setMinAmountRupees] = useState("");
  const [maxAmountRupees, setMaxAmountRupees] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceEntity | null>(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{ type: "ISSUE" | "CANCEL"; invoice: InvoiceEntity } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const listOptions = (): InvoiceListOptions => ({
    division, gstFilter, status: statusFilter as InvoiceListOptions["status"], invoiceType: typeFilter as InvoiceListOptions["invoiceType"], paymentMode: paymentModeFilter as InvoiceListOptions["paymentMode"],
    dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
    minAmountPaise: minAmountRupees ? Math.round(Number(minAmountRupees) * 100) : undefined,
    maxAmountPaise: maxAmountRupees ? Math.round(Number(maxAmountRupees) * 100) : undefined,
    search: searchQuery || undefined, invoiceId: linkedInvoiceId || undefined,
  });
  const loadData = async () => {
    const requestId = ++listRequest.current;
    setLoading(true); setLoadError("");
    try {
      const result = await getInvoicePage({ ...listOptions(), page, limit: 20 });
      if (requestId !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      const invData = result.invoices;
      setInvoices(invData); setTotal(result.total); setTotalPages(result.totalPages);
      const requestedInvoiceId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("invoiceId") : null;
      if (requestedInvoiceId && invData.some((invoice) => invoice.id === requestedInvoiceId)) setExpandedInvoiceId(requestedInvoiceId);
    } catch (error) {
      if (requestId === listRequest.current) setLoadError(error instanceof Error ? error.message : "Invoice records could not be loaded.");
    } finally {
      if (requestId === listRequest.current) setLoading(false);
    }
  };

  useAdminRefresh(loadData);

  useEffect(() => {
    const invoiceId = new URLSearchParams(window.location.search).get("invoiceId");
    if (invoiceId) { setLinkedInvoiceId(invoiceId); setPage(1); }
  }, []);

  useEffect(() => {
    Promise.all([getCustomers(), getServices(), getAdvanceOrders()]).then(([customerData, serviceData, advanceData]) => {
      setCustomers(customerData.customers);
      setServices(serviceData);
      setAdvances(advanceData);
    }).catch((error) => console.error("Invoice reference data failed to load", error));
  }, []);

  useEffect(() => {
    listRequest.current += 1;
    setLoading(true);
    const timer = window.setTimeout(() => { void loadData(); }, searchQuery ? 250 : 0);
    return () => { window.clearTimeout(timer); listRequest.current += 1; };
  }, [division, gstFilter, statusFilter, typeFilter, paymentModeFilter, dateFrom, dateTo, minAmountRupees, maxAmountRupees, searchQuery, linkedInvoiceId, page]);

  const handleExportCsv = (format: ReportFormat) => { void (async () => {
    try {
    const header = ["Invoice No", "Issue Date", "Due Date", "Customer", "Division", "Type", "GST", "Total (INR)", "Paid (INR)", "Balance (INR)", "Status", "Payment Mode"];
    const matches = await getInvoicesForExport(listOptions());
    const rows = matches.map((i) => [
      i.invoiceNumber,
      i.issueDate,
      i.dueDate,
      i.customerName || "",
      displayLabel(i.businessDivision),
      displayLabel(i.invoiceType),
      i.gstEnabled ? "GST" : "NON_GST",
      i.totalPaise / 100,
      i.paidPaise / 100,
      i.balancePaise / 100,
      displayLabel(i.status),
      i.paymentMode ? paymentMethodLabel(i.paymentMode) : "",
    ]);
    await downloadReport(`cenexa-invoices-${division.toLowerCase()}.csv`, [header, ...rows], format);
    } catch (error) { setLoadError(error instanceof Error ? error.message : "Unable to export invoices."); }
  })(); };

  const changeDatePreset = (preset: AdminDatePreset) => {
    setDatePreset(preset); setPage(1);
    if (preset === "CUSTOM") return;
    const range = normalizeAdminDateRange(preset);
    setDateFrom(range.from || ""); setDateTo(range.to || "");
  };

  const handleCreateSuccess = async (input: CreateInvoiceInput) => {
    await createInvoice(input);
    await loadData();
  };

  const confirmInvoiceAction = async (reason?: string) => {
    if (!confirmTarget || confirmBusy) return;
    setConfirmBusy(true); setConfirmError("");
    try {
      if (confirmTarget.type === "CANCEL") await cancelInvoice(confirmTarget.invoice.id, reason || "");
      else await issueDraftInvoice(confirmTarget.invoice.id);
      setConfirmTarget(null);
      await loadData();
    } catch (error) {
      setConfirmError(error instanceof Error ? error.message : "The invoice action failed.");
    } finally { setConfirmBusy(false); }
  };

  // Metrics
  const visibleInvoices = loading || loadError ? [] : invoices;
  const totalBilledPaise = visibleInvoices.reduce((acc, curr) => acc + curr.totalPaise, 0);
  const activeInvoices = visibleInvoices.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED");
  const totalPaidPaise = activeInvoices.reduce((acc, curr) => acc + curr.paidPaise + (curr.advanceAppliedPaise || 0), 0);
  const totalBalancePaise = activeInvoices.reduce((acc, curr) => acc + curr.balancePaise, 0);
  const today = normalizeAdminDateRange("TODAY").from || "";
  const overduePaise = activeInvoices.filter((invoice) => invoice.balancePaise > 0 && invoice.dueDate < today).reduce((acc, curr) => acc + curr.balancePaise, 0);
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));

  return (
      <div className="space-y-5">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[18px] border border-[#e4e8f1] bg-white p-5 shadow-[0_8px_24px_rgba(38,58,103,.05)]">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#edf3ff] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#155dfc] mb-2">
            <Receipt size={13} />
            <span>Finance workspace</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Billing &amp; Invoices</h1>
          <p className="text-xs text-slate-500 mt-1">Manage invoices, collections and outstanding payments.</p>
        </div>

        <Link
          href="/admin/finance/invoices/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Create Invoice
        </Link>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Invoice value", loading || loadError ? "—" : formatPaise(totalBilledPaise), "On this page, including drafts", "from-[#f1f6ff] to-[#dce7fc]", "text-[#155dfc]"],
          ["Payments and advances applied", loading || loadError ? "—" : formatPaise(totalPaidPaise), "On this page; excludes drafts and cancellations", "from-[#f0fcf6] to-[#d7f5e8]", "text-emerald-600"],
          ["Outstanding", loading || loadError ? "—" : formatPaise(totalBalancePaise), "On this page", "from-[#fff8f1] to-[#fce7d5]", "text-orange-600"],
          ["Overdue", loading || loadError ? "—" : formatPaise(overduePaise), "On this page", "from-[#fff2f4] to-[#fbdde3]", "text-rose-600"],
        ].map(([label, value, note, gradient, iconTone]) => (
          <article key={label} className={`relative overflow-hidden rounded-[14px] border border-white/70 bg-gradient-to-br ${gradient} p-4 shadow-[0_8px_24px_rgba(38,58,103,.05)]`}>
            <div className={`grid h-8 w-8 place-items-center rounded-[9px] bg-white/60 ${iconTone}`}><CircleDollarSign size={18} /></div>
            <p className="mt-2 text-[11px] font-semibold text-[#344054]">{label}</p>
            <p className="mt-0.5 text-[24px] font-extrabold tracking-[-.04em] text-[#101828] tabular-nums">{value}</p>
            <p className="mt-0.5 text-[9px] font-medium text-[#667085]">{note}</p>
          </article>
        ))}
      </div>

      <AdminFilterToolbar
        hasAdditionalFilters={gstFilter !== "ALL" || typeFilter !== "ALL" || Boolean(minAmountRupees) || Boolean(maxAmountRupees) || Boolean(linkedInvoiceId)}
        search={searchQuery}
        onSearchChange={(value) => { if (value !== searchQuery) { listRequest.current += 1; setLoading(true); } setSearchQuery(value); setPage(1); }}
        searchPlaceholder="Search invoice, customer, code or service…"
        datePreset={datePreset}
        onDatePresetChange={changeDatePreset}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); setPage(1); }}
        onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); setPage(1); }}
        division={division}
        onDivisionChange={(value) => { setDivision(value); setPage(1); }}
        status={statusFilter}
        statuses={[{ value: "DRAFT", label: "Draft" }, { value: "PENDING", label: "Issued / Pending" }, { value: "PART_PAID", label: "Partly Paid" }, { value: "PAID", label: "Paid" }, { value: "OVERDUE", label: "Overdue" }, { value: "CANCELLED", label: "Cancelled" }, { value: "REFUNDED", label: "Refunded" }]}
        onStatusChange={(value) => { setStatusFilter(value); setPage(1); }}
        paymentMethod={paymentModeFilter}
        paymentMethods={[...PAYMENT_METHOD_OPTIONS, { value: "CREDIT", label: "Credit" }]}
        onPaymentMethodChange={(value) => { setPaymentModeFilter(value); setPage(1); }}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivision("COMBINED"); setStatusFilter("ALL"); setPaymentModeFilter("ALL"); setGstFilter("ALL"); setTypeFilter("ALL"); setMinAmountRupees(""); setMaxAmountRupees(""); setLinkedInvoiceId(""); const url = new URL(window.location.href); url.searchParams.delete("invoiceId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }}
        onExport={handleExportCsv}
      >
        <label className="flex items-center gap-2"><span className="sr-only">Tax regime</span><select value={gstFilter} onChange={(event) => { setGstFilter(event.target.value as "ALL" | "GST" | "NON_GST"); setPage(1); }} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">All Tax Regimes</option><option value="GST">GST Registered</option><option value="NON_GST">Non-GST Only</option></select></label>
        <label><span className="sr-only">Invoice type</span><select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">All Invoice Types</option><option value="TAX_INVOICE">Tax Invoice</option><option value="ADVANCE_INVOICE">Advance Invoice</option><option value="CREDIT">Credit</option><option value="EMI">EMI</option></select></label>
        <input type="number" min="0" step="0.01" aria-label="Minimum invoice amount in rupees" placeholder="Minimum ₹" value={minAmountRupees} onChange={(event) => { setMinAmountRupees(event.target.value); setPage(1); }} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs" />
        <input type="number" min="0" step="0.01" aria-label="Maximum invoice amount in rupees" placeholder="Maximum ₹" value={maxAmountRupees} onChange={(event) => { setMaxAmountRupees(event.target.value); setPage(1); }} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs" />
        <button type="button" onClick={() => window.print()} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">Print</button>
      </AdminFilterToolbar>
      {linkedInvoiceId && <div className="flex items-center gap-3 text-xs text-slate-600"><span>Showing the linked invoice.</span><button type="button" className="font-semibold text-[#124BFF] underline" onClick={() => { setLinkedInvoiceId(""); const url = new URL(window.location.href); url.searchParams.delete("invoiceId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }}>Show all invoices</button></div>}
      {loadError && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"><span>{loadError}</span><button type="button" onClick={() => void loadData()} className="font-bold underline">Retry</button></div>}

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
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">{loading ? "Loading invoices…" : loadError ? "Invoices could not be loaded." : "No invoices match the current filters."}</p>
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
                visibleInvoices.map((inv) => {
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
                          <Link href={`/admin/customers/${encodeURIComponent(inv.customerId)}`} className="font-semibold text-slate-900 hover:text-[#155dfc] hover:underline">{inv.customerName}</Link>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {inv.customerGstin || "Non-GST"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                            {displayLabel(inv.invoiceType)}
                          </span>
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
                            {displayLabel(inv.status)}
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
                                  onClick={() => { setConfirmError(""); setConfirmTarget({ type: "ISSUE", invoice: inv }); }}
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
                            {(() => { const customer = customerById.get(inv.customerId); const href = buildWhatsAppUrl(customer?.phone, invoiceWhatsAppMessage({ customerName: inv.customerName || customer?.companyName || "Customer", invoiceNumber: inv.invoiceNumber, amountPaise: inv.totalPaise, balancePaise: inv.balancePaise, status: displayLabel(inv.status), description: inv.items[0]?.description })); return href ? <a href={href} target="_blank" rel="noreferrer" className="rounded-lg px-1.5 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50" title="Share invoice via WhatsApp">WhatsApp</a> : null; })()}
                            <Link href={`/admin/finance/payments?invoiceId=${encodeURIComponent(inv.id)}`} className="rounded-lg px-1.5 py-1 text-[10px] font-bold text-[#155dfc] hover:bg-blue-50">Payments</Link>
                            {inv.paidPaise === 0 && inv.status !== "CANCELLED" && (
                              <button
                                type="button"
                              onClick={() => { setConfirmError(""); setConfirmTarget({ type: "CANCEL", invoice: inv }); }}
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
                          <td colSpan={11} className="p-4 pl-12">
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
                                    <th className="py-1 text-right">Rate</th>
                                    <th className="py-1 text-center">Qty</th>
                                    <th className="py-1 text-right">Amount</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {inv.items.map((itm) => (
                                    <tr key={itm.id}>
                                      <td className="py-2 text-slate-800 font-medium">{itm.description}</td>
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
      <div className="flex items-center justify-between text-xs text-slate-600"><span>{loading || loadError ? "Loading invoice count" : `${total} matching invoices · Page ${page} of ${totalPages}`}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>

      <CreateInvoiceModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        customers={customers}
        services={services}
        advances={advances}
        onSuccess={handleCreateSuccess}
      />

      <InvoicePrintModal invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />
      <ConfirmActionDialog
        open={Boolean(confirmTarget)}
        action={confirmTarget?.type === "CANCEL" ? "Cancel" : "Issue"}
        recordName="invoice"
        reference={confirmTarget?.invoice.invoiceNumber}
        consequence={confirmTarget?.type === "CANCEL"
          ? "This will cancel the unpaid invoice and release linked billing occurrences. Issued financial history remains preserved."
          : "This will issue the draft invoice and make it part of the customer billing record."}
        requiresReason={confirmTarget?.type === "CANCEL"}
        busy={confirmBusy}
        error={confirmError}
        onCancel={() => { if (!confirmBusy) setConfirmTarget(null); }}
        onConfirm={confirmInvoiceAction}
      />
    </div>
  );
}
