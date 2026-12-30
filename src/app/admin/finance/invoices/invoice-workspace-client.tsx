"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  FileText,
  Eye,
  Plus,
  Receipt,
  Trash2,
  CircleDollarSign,
} from "lucide-react";
import { InvoiceEntity, CustomerEntity, ServiceEntity, AdvanceOrderEntity, formatPaise } from "@/types/admin";
import {
  getInvoicePage,
  getInvoicesForExport,
  type InvoiceListOptions,
  createInvoice,
  cancelInvoiceAction,
  issueDraftInvoiceAction,
  deleteDraftInvoiceAction,
  CreateInvoiceInput,
} from "@/lib/data/invoices";
import { getInvoiceReferenceData } from "@/lib/data/invoice-workspace";
import { CreateInvoiceModal } from "@/components/admin/billing/create-invoice-modal";
import { InvoicePrintModal } from "@/components/admin/billing/invoice-print-modal";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { AdminStatusBadge } from "@/components/admin/admin-status-badge";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { paymentMethodLabel } from "@/lib/admin-controls/payment-methods";
import { displayLabel } from "@/lib/admin-controls/display-labels";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { InvoiceShareButton } from "@/components/admin/billing/invoice-share-button";

type InvoicePageData = { invoices: InvoiceEntity[]; total: number; totalPages: number };

export function InvoiceWorkspaceClient({
  initialData,
  initialInvoiceId = "",
  initialError = "",
}: {
  initialData: InvoicePageData;
  initialInvoiceId?: string;
  initialError?: string;
}) {
  const [invoices, setInvoices] = useState<InvoiceEntity[]>(initialData.invoices);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(initialError);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(initialData.total);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);
  const [linkedInvoiceId, setLinkedInvoiceId] = useState(initialInvoiceId);
  const listRequest = useRef(0);
  const skipInitialListLoad = useRef(true);

  // Filters
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceEntity | null>(
    initialInvoiceId ? initialData.invoices.find((invoice) => invoice.id === initialInvoiceId) || null : null,
  );
  const [confirmTarget, setConfirmTarget] = useState<{ type: "ISSUE" | "CANCEL" | "DELETE"; invoice: InvoiceEntity } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  const listOptions = (): InvoiceListOptions => ({
    division,
    dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
    search: searchQuery || undefined, invoiceId: linkedInvoiceId || undefined,
  });
  const loadData = useCallback(async () => {
    const requestId = ++listRequest.current;
    setLoading(true); setLoadError("");
    try {
      const result = await getInvoicePage({
        division,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        search: searchQuery || undefined,
        invoiceId: linkedInvoiceId || undefined,
        page,
        limit: 20,
      });
      if (requestId !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      const invData = result.invoices;
      setInvoices(invData); setTotal(result.total); setTotalPages(result.totalPages);
      const requestedInvoiceId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("invoiceId") : null;
      if (requestedInvoiceId && invData.some((invoice) => invoice.id === requestedInvoiceId)) setPreviewInvoice(invData.find((invoice) => invoice.id === requestedInvoiceId) || null);
    } catch (error) {
      if (requestId === listRequest.current) setLoadError(error instanceof Error ? error.message : "Invoice records could not be loaded.");
    } finally {
      if (requestId === listRequest.current) setLoading(false);
    }
  }, [division, dateFrom, dateTo, searchQuery, linkedInvoiceId, page]);

  useAdminRefresh(loadData);

  useEffect(() => {
    getInvoiceReferenceData().then((referenceData) => {
      setCustomers(referenceData.customers);
      setServices(referenceData.services);
      setAdvances(referenceData.advances);
    }).catch((error) => console.error("Invoice reference data failed to load", error));
  }, []);

  useEffect(() => {
    if (skipInitialListLoad.current) {
      skipInitialListLoad.current = false;
      return;
    }
    listRequest.current += 1;
    setLoading(true);
    const timer = window.setTimeout(() => { void loadData(); }, searchQuery ? 250 : 0);
    return () => { window.clearTimeout(timer); listRequest.current += 1; };
  }, [division, dateFrom, dateTo, searchQuery, linkedInvoiceId, page, loadData]);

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
    setConfirmBusy(true); setConfirmError(""); setActionNotice("");
    try {
      const result = confirmTarget.type === "CANCEL"
        ? await cancelInvoiceAction(confirmTarget.invoice.id, reason || "")
        : confirmTarget.type === "ISSUE"
          ? await issueDraftInvoiceAction(confirmTarget.invoice.id)
          : await deleteDraftInvoiceAction(confirmTarget.invoice.id);
      if (!result.ok) {
        setConfirmError(result.error);
        return;
      }
      setConfirmTarget(null);
      setActionNotice(result.message);
      await loadData();
    } catch {
      setConfirmError("Unable to complete the request. Please try again.");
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

        <Link prefetch={false}
          href="/admin/finance/invoices/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Create Invoice
        </Link>
      </div>

      {/* KPI Stats Strip */}
      {actionNotice && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice("")} className="underline">Dismiss</button>
        </div>
      )}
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
        hasAdditionalFilters={Boolean(linkedInvoiceId)}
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
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivision("COMBINED"); setLinkedInvoiceId(""); const url = new URL(window.location.href); url.searchParams.delete("invoiceId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }}
        onExport={handleExportCsv}
      />
      {linkedInvoiceId && <div className="flex items-center gap-3 text-xs text-slate-600"><span>Showing the linked invoice.</span><button type="button" className="font-semibold text-[#124BFF] underline" onClick={() => { setLinkedInvoiceId(""); const url = new URL(window.location.href); url.searchParams.delete("invoiceId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }}>Show all invoices</button></div>}
      {loadError && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"><span>{loadError}</span><button type="button" onClick={() => void loadData()} className="font-bold underline">Retry</button></div>}

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                <th className="py-3 px-3">Invoice No.</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Date / Due</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3 text-right">Balance</th>
                <th className="py-3 px-3 text-right">Status</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">{loading ? "Loading invoices…" : loadError ? "Invoices could not be loaded." : "No invoices match the current filters."}</p>
                    <div>
                      <Link prefetch={false}
                        href="/admin/finance/invoices/new"
                        className="inline-block px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Create First Invoice
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                visibleInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">
                          <FileText size={13} /> {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-3">
                          <Link prefetch={false} href={`/admin/customers/${encodeURIComponent(inv.customerId)}`} className="font-semibold text-slate-900 hover:text-[#155dfc] hover:underline">{inv.customerName}</Link>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {inv.customerGstin || "Non-GST"}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          <div>{inv.issueDate}</div>
                          <div className="text-[10px] text-slate-400">Due: {inv.dueDate}</div>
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
                          <AdminStatusBadge status={inv.status}>
                            {displayLabel(inv.status)}
                          </AdminStatusBadge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="View invoice"
                              aria-label={`View invoice ${inv.invoiceNumber}`}
                            >
                              <Eye size={14} />
                            </button>
                            {inv.status !== "DRAFT" && inv.status !== "CANCELLED" && (() => { const customer = customerById.get(inv.customerId); return <InvoiceShareButton compact invoiceId={inv.id} customerName={inv.customerName || customer?.companyName || "Customer"} customerPhone={customer?.phone} invoiceNumber={inv.invoiceNumber} amountPaise={inv.totalPaise} subtotalPaise={inv.subtotalPaise} taxPaise={inv.totalTaxPaise} amountReceivedPaise={inv.paidPaise} paymentMethod={inv.paymentMode ? paymentMethodLabel(inv.paymentMode) : undefined} balancePaise={inv.balancePaise} status={inv.status} description={inv.items[0]?.description} issueDate={inv.issueDate} />; })()}
                            {inv.status !== "DRAFT" && <Link prefetch={false} href={`/admin/finance/payments?invoiceId=${encodeURIComponent(inv.id)}`} className="rounded-lg px-1.5 py-1 text-[10px] font-bold text-[#155dfc] hover:bg-blue-50">Payments</Link>}
                            {inv.status === "DRAFT" && (
                              <button
                                type="button"
                                onClick={() => { setPreviewInvoice(null); setConfirmError(""); setConfirmTarget({ type: "DELETE", invoice: inv }); }}
                                className="grid h-8 w-8 place-items-center rounded-lg text-rose-700 hover:bg-rose-50 transition-colors"
                                title="Delete draft invoice"
                                aria-label={`Delete draft invoice ${inv.invoiceNumber}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                ))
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

      <InvoicePrintModal
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onIssueDraft={(invoice) => { setPreviewInvoice(null); setConfirmError(""); setConfirmTarget({ type: "ISSUE", invoice }); }}
        onDeleteDraft={(invoice) => { setPreviewInvoice(null); setConfirmError(""); setConfirmTarget({ type: "DELETE", invoice }); }}
        onCancelInvoice={(invoice) => { setPreviewInvoice(null); setConfirmError(""); setConfirmTarget({ type: "CANCEL", invoice }); }}
      />
      <ConfirmActionDialog
        open={Boolean(confirmTarget)}
        action={confirmTarget?.type === "CANCEL" ? "Cancel" : confirmTarget?.type === "DELETE" ? "Delete draft" : "Issue"}
        recordName="invoice"
        reference={confirmTarget?.invoice.invoiceNumber}
        consequence={confirmTarget?.type === "CANCEL"
          ? "This will cancel the unpaid invoice and release linked billing occurrences. Issued financial history remains preserved."
          : confirmTarget?.type === "DELETE"
            ? "This permanently deletes only this unissued draft. Issued invoices and financial records cannot be deleted."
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
