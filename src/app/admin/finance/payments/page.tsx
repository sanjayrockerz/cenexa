"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { NumericInput } from "@/components/ui/numeric-input";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { normalizeAdminDateRange, type AdminDatePreset, getBusinessDateString } from "@/lib/admin-controls/date-range";
import { PAYMENT_METHOD_OPTIONS, paymentMethodLabel } from "@/lib/admin-controls/payment-methods";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { getPaymentsPage, getPaymentsForExport, recordPayment, recordProjectPayment, editPayment, cancelPayment } from "@/lib/data/payments";
import { getProjectPaymentContext, getFinalSettlementPaymentIds } from "@/lib/data/project-payment-context";
import { getCustomers } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { getInvoices } from "@/lib/data/invoices";
import { type PaymentEntity, type CustomerEntity, type ProjectEntity, type InvoiceEntity, formatPaise, rupeesToPaise } from "@/types/admin";

type Method = "BANK_TRANSFER" | "CASH";
type PaymentKind = "ADVANCE" | "SETTLEMENT";
type ProjectContext = Awaited<ReturnType<typeof getProjectPaymentContext>>;

function paymentLabel(payment: PaymentEntity, finalSettlementIds: Set<string>) {
  if (payment.projectPaymentType === "ADVANCE" || payment.allocationType === "ADVANCE_DEPOSIT") return "Advance";
  if (finalSettlementIds.has(payment.id)) return "Final Settlement";
  return "Settlement";
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentEntity[]>([]);
  const [finalSettlementIds, setFinalSettlementIds] = useState<Set<string>>(new Set());
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const requestCount = useRef(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentEntity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PaymentEntity | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [kind, setKind] = useState<PaymentKind>("SETTLEMENT");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(getBusinessDateString);
  const [method, setMethod] = useState<Method>("BANK_TRANSFER");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [context, setContext] = useState<ProjectContext | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const recordKey = useRef<string | null>(null);

  const dateResult = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);

  const loadList = async () => {
    const request = ++requestCount.current;
    if (dateResult.error) { setListError(dateResult.error); setListLoading(false); return; }
    if (search !== debouncedSearch) { setListLoading(true); return; }
    setListLoading(true);
    try {
      const result = await getPaymentsPage({ division, query: debouncedSearch, dateFrom: dateResult.range.from, dateTo: dateResult.range.to, page, limit: 20 });
      if (request !== requestCount.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setPayments(result.payments); setTotal(result.total); setTotalPages(result.totalPages); setListError("");
    } catch (error) { if (request === requestCount.current) setListError(error instanceof Error ? error.message : "Unable to load payments."); }
    finally { if (request === requestCount.current) setListLoading(false); }
  };
  const loadLookups = async () => {
    try {
      const [customerResult, projectResult, invoiceResult] = await Promise.all([getCustomers(), getProjects(), getInvoices()]);
      setCustomers(customerResult.customers);
      setProjects(projectResult);
      setInvoices(invoiceResult.filter((invoice) => invoice.status !== "DRAFT" && invoice.status !== "CANCELLED"));
    } catch (error) { setListError(error instanceof Error ? error.message : "Unable to load payment options."); }
  };
  useAdminRefresh(async () => { await Promise.all([loadList(), loadLookups()]); });
  useEffect(() => { void loadLookups(); }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "advance") { setKind("ADVANCE"); setOpen(true); }
    const requestedCustomer = params.get("customerId");
    const requestedInvoice = params.get("invoiceId");
    if (requestedCustomer) { setCustomerId(requestedCustomer); setOpen(true); }
    if (requestedInvoice) { setInvoiceId(requestedInvoice); setOpen(true); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedSearch(search), 300); return () => window.clearTimeout(timer); }, [search]);
  useEffect(() => { void loadList(); return () => { requestCount.current += 1; }; }, [division, search, debouncedSearch, dateResult, page]);
  useEffect(() => {
    const ids = [...new Set(payments.filter((payment) => payment.projectId && payment.projectPaymentType === "SETTLEMENT").map((payment) => payment.projectId!))];
    if (!ids.length) { setFinalSettlementIds(new Set()); return; }
    let active = true;
    getFinalSettlementPaymentIds(ids).then((result) => { if (active) setFinalSettlementIds(new Set(result)); }).catch(() => { if (active) setFinalSettlementIds(new Set()); });
    return () => { active = false; };
  }, [payments]);
  useEffect(() => {
    if (!projectId || !open) { setContext(null); setContextLoading(false); return; }
    let active = true;
    setContextLoading(true);
    getProjectPaymentContext(projectId).then((result) => { if (active) { setContext(result); setContextLoading(false); } })
      .catch((error) => { if (active) { setContext(null); setContextLoading(false); setFormError(error instanceof Error ? error.message : "Unable to load project payments."); } });
    return () => { active = false; };
  }, [projectId, open]);

  const customerProjects = projects.filter((project) => project.customerId === customerId);
  const eligibleInvoices = invoices.filter((invoice) => invoice.customerId === customerId && invoice.balancePaise > 0 && (!projectId || (invoice.projectId === projectId && invoice.invoiceType === "TAX_INVOICE")));
  const projectValue = context?.project.agreedValuePaise || 0;
  const previous = context?.reconciliation.receivedPaise || 0;
  const previousExcludingEdit = previous - (editing?.projectId === projectId ? editing.amountPaise : 0);
  const balanceBeforePayment = Math.max(0, projectValue - previousExcludingEdit);
  const proposed = rupeesToPaise(amount);
  const afterReceived = previousExcludingEdit + proposed;
  const afterBalance = Math.max(0, projectValue - afterReceived);
  const selectedInvoice = invoices.find((invoice) => invoice.id === invoiceId);

  const startNew = () => {
    setEditing(null); setCustomerId(""); setProjectId(""); setInvoiceId(""); setKind("SETTLEMENT");
    setAmount(0); setDate(getBusinessDateString()); setMethod("BANK_TRANSFER"); setReference(""); setReason(""); setFormError("");
    recordKey.current = null; setOpen(true);
  };
  const startEdit = (payment: PaymentEntity) => {
    setEditing(payment); setCustomerId(payment.customerId); setProjectId(payment.projectId || ""); setInvoiceId(payment.invoiceId || "");
    setKind(payment.projectPaymentType || (payment.allocationType === "ADVANCE_DEPOSIT" ? "ADVANCE" : "SETTLEMENT"));
    setAmount(payment.amountPaise / 100); setDate(payment.paymentDate);
    setMethod(payment.paymentMode as Method); setReference(payment.referenceNote || ""); setReason(""); setFormError(""); setOpen(true);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!customerId || !date || proposed <= 0) { setFormError("Choose a customer, date and positive amount."); return; }
    if (projectId && (!context || context.project.customerId !== customerId)) { setFormError("Select a valid customer project."); return; }
    if (projectId && projectValue > 0 && afterReceived > projectValue) { setFormError("Payment exceeds the remaining project value."); return; }
    if (selectedInvoice && selectedInvoice.customerId !== customerId) { setFormError("Invoice does not belong to the selected customer."); return; }
    if (editing && reason.trim().length < 12) { setFormError("Enter a correction reason of at least 12 characters."); return; }
    setBusy(true); setFormError("");
    try {
      if (editing) {
        await editPayment({ paymentId: editing.id, amountPaise: proposed, paymentMode: method, paymentDate: date, referenceNote: reference, reason });
      } else if (projectId) {
        const key = recordKey.current || (recordKey.current = crypto.randomUUID());
        await recordProjectPayment({ projectId, customerId, invoiceId: invoiceId || undefined, paymentType: kind, amountPaise: proposed, paymentMode: method, paymentDate: date, referenceNote: reference, idempotencyKey: key });
      } else {
        const key = recordKey.current || (recordKey.current = crypto.randomUUID());
        await recordPayment({ customerId, invoiceId: invoiceId || undefined, businessDivision: selectedInvoice?.businessDivision || customers.find((item) => item.id === customerId)?.businessDivisions[0] || "WEB_DEV", amountPaise: proposed, paymentMode: method, paymentDate: date, referenceNote: reference, allocationType: invoiceId ? "DIRECT_INVOICE" : "ON_ACCOUNT", idempotencyKey: key });
      }
      recordKey.current = null; setOpen(false); await loadList();
    } catch (error) { setFormError(error instanceof Error ? error.message : "Could not save payment."); }
    finally { setBusy(false); }
  };
  const deletePayment = async (correctionReason?: string) => {
    if (!deleteTarget || busy) return;
    setBusy(true); setDeleteError("");
    try { await cancelPayment(deleteTarget.id, correctionReason || ""); setDeleteTarget(null); await loadList(); }
    catch (error) { setDeleteError(error instanceof Error ? error.message : "Could not cancel payment."); }
    finally { setBusy(false); }
  };
  const exportRows = (format: ReportFormat) => { void (async () => {
    try {
      const rows = await getPaymentsForExport({ division, query: search, dateFrom: dateResult.range.from, dateTo: dateResult.range.to });
      const projectIds = [...new Set(rows.filter((payment) => payment.projectId && payment.projectPaymentType === "SETTLEMENT").map((payment) => payment.projectId!))];
      const finalIds = new Set<string>();
      for (let offset = 0; offset < projectIds.length; offset += 100) {
        for (const id of await getFinalSettlementPaymentIds(projectIds.slice(offset, offset + 100))) finalIds.add(id);
      }
      await downloadReport("cenexa-payments", [["Reference", "Customer", "Project", "Date", "Payment Type", "Method", "Invoice", "Amount (INR)", "Remarks"], ...rows.map((payment) => [payment.advanceNumber || payment.paymentNumber, payment.customerName || "", payment.projectName || "", payment.paymentDate, paymentLabel(payment, finalIds), paymentMethodLabel(payment.paymentMode), payment.invoiceNumber || "", payment.amountPaise / 100, payment.referenceNote || ""])], format);
    } catch (error) { setListError(error instanceof Error ? error.message : "Unable to export payments."); }
  })(); };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-[#17212b]">Payments</h1><button type="button" onClick={startNew} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#124BFF] px-4 text-sm font-semibold text-white"><Plus size={16} /> Record Payment</button></div>
    <AdminFilterToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} searchPlaceholder="Search payments…" datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={setDateFrom} onDateToChange={setDateTo} division={division} onDivisionChange={(value) => { setDivision(value); setPage(1); }} onClear={() => { setSearch(""); setDivision("COMBINED"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setPage(1); }} onExport={exportRows} />
    {listError && <p role="alert" className="text-sm text-rose-700">{listError}</p>}
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[760px] text-left text-xs"><thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="p-3">Reference</th><th className="p-3">Customer / Project</th><th className="p-3">Date</th><th className="p-3">Payment Type</th><th className="p-3">Method</th><th className="p-3 text-right">Amount</th><th className="p-3 text-right">Actions</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{listLoading || search !== debouncedSearch ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">Loading payments…</td></tr> : payments.length === 0 ? <tr><td colSpan={7} className="p-8 text-center text-slate-500">No payments match these filters.</td></tr> : payments.map((payment) => <tr key={payment.id}>
        <td className="p-3 font-semibold text-[#124BFF]">{payment.advanceId ? <Link href={"/admin/finance/advances?advanceId=" + encodeURIComponent(payment.advanceId)}>{payment.advanceNumber}</Link> : payment.paymentNumber}{payment.invoiceNumber && <span className="block text-[11px] font-normal text-slate-500">{payment.invoiceNumber}</span>}</td>
        <td className="p-3"><Link href={"/admin/customers/" + payment.customerId} className="font-semibold text-slate-900 hover:underline">{payment.customerName}</Link><span className="block text-slate-500">{payment.projectName || "No project"}</span></td>
        <td className="p-3 text-slate-600">{payment.paymentDate}</td><td className="p-3">{paymentLabel(payment, finalSettlementIds)}</td><td className="p-3">{paymentMethodLabel(payment.paymentMode)}</td><td className="p-3 text-right font-semibold tabular-nums">{formatPaise(payment.amountPaise)}</td>
        <td className="p-3 text-right"><div className="flex justify-end gap-1">{(payment.paymentMode === "CASH" || payment.paymentMode === "BANK_TRANSFER") && <button type="button" title="Edit payment" aria-label={"Edit " + payment.paymentNumber} onClick={() => startEdit(payment)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"><Pencil size={16} /></button>}<button type="button" title="Delete payment" aria-label={"Delete " + payment.paymentNumber} onClick={() => { setDeleteTarget(payment); setDeleteError(""); }} className="grid h-9 w-9 place-items-center rounded-lg text-rose-600 hover:bg-rose-50"><Trash2 size={16} /></button></div></td>
      </tr>)}</tbody></table></div>
    <div className="flex items-center justify-between text-xs text-slate-600"><span>{total} payments · Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || listLoading} onClick={() => setPage(page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || listLoading} onClick={() => setPage(page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>
    {open && <AdminDialog open onClose={() => { if (!busy) setOpen(false); }} size="large" label={editing ? "Edit payment" : "Record payment"} className="!max-w-[760px]">
      <div className="admin-dialog__header"><h2 className="text-base font-bold">{editing ? "Edit Payment" : "Record Payment"}</h2><button type="button" aria-label="Close payment form" disabled={busy} onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg"><X size={18} /></button></div>
      <form className="admin-dialog__form" onSubmit={save}><div className="admin-dialog__body space-y-4 text-xs">
        {formError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-700">{formError}</p>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5">Customer *<select required disabled={Boolean(editing)} value={customerId} onChange={(event) => { setCustomerId(event.target.value); setProjectId(""); setInvoiceId(""); }} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="">Select customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.companyName}</option>)}</select></label>
        <label className="space-y-1.5">Project <select disabled={Boolean(editing)} value={projectId} onChange={(event) => { setProjectId(event.target.value); setInvoiceId(""); }} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="">Standalone invoice or on account</option>{customerProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label></div>
        {projectId && <div className="grid grid-cols-3 gap-2">{[["Project value", projectValue], ["Previously received", previousExcludingEdit], ["Balance", balanceBeforePayment]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-slate-50 p-3"><span className="block text-slate-500">{label}</span><strong className="mt-1 block text-sm tabular-nums">{contextLoading ? "…" : formatPaise(Number(value))}</strong></div>)}</div>}
        {!editing && projectId && <fieldset><legend className="mb-1.5 text-slate-600">Payment type</legend><div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1">{(["ADVANCE", "SETTLEMENT"] as const).map((option) => <button type="button" key={option} aria-pressed={kind === option} onClick={() => { setKind(option); if (option === "ADVANCE") setInvoiceId(""); }} className={"rounded-md px-4 py-1.5 font-semibold " + (kind === option ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}>{option === "ADVANCE" ? "Advance" : "Settlement"}</button>)}</div></fieldset>}
        {kind === "SETTLEMENT" && <label className="block space-y-1.5">Eligible invoice (optional)<select disabled={Boolean(editing)} value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="">No invoice allocation</option>{eligibleInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoiceNumber} · {formatPaise(invoice.balancePaise)} outstanding</option>)}{editing?.invoiceId && !eligibleInvoices.some((invoice) => invoice.id === editing.invoiceId) && <option value={editing.invoiceId}>{editing.invoiceNumber}</option>}</select></label>}
        <div className="grid gap-3 sm:grid-cols-[minmax(130px,170px)_minmax(150px,175px)_minmax(150px,190px)]"><label className="space-y-1.5">Amount received *<NumericInput required min={0.01} value={amount} onValueChange={setAmount} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label><label className="space-y-1.5">Payment date *<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label><label className="space-y-1.5">Payment method<select value={method} onChange={(event) => setMethod(event.target.value as Method)} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3">{PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
        <label className="block space-y-1.5">Reference / Remarks<input value={reference} onChange={(event) => setReference(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3" maxLength={500} placeholder="Payment reference or remarks" /></label>
        {editing && <label className="block space-y-1.5">Correction reason *<input required minLength={12} value={reason} onChange={(event) => setReason(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-3" placeholder="Explain the correction for the audit trail" /></label>}
        {projectId && <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm"><div className="flex justify-between"><span className="text-slate-500">After this payment</span><strong>{formatPaise(afterReceived)}</strong></div><div className="flex justify-between"><span className="text-slate-500">Remaining project balance</span><strong>{formatPaise(afterBalance)}</strong></div>{afterBalance === 0 && <p className="font-semibold text-emerald-700">Project value paid in full</p>}</div>}
      </div><div className="admin-dialog__footer"><button type="button" onClick={() => setOpen(false)} disabled={busy} className="h-10 rounded-lg border border-slate-200 px-4">Cancel</button><button type="submit" disabled={busy || contextLoading} className="h-10 rounded-lg bg-[#124BFF] px-4 font-semibold text-white disabled:opacity-50">{busy ? "Saving?" : "Save Payment"}</button></div></form>
    </AdminDialog>}
    <ConfirmActionDialog open={Boolean(deleteTarget)} action="Delete" recordName="payment" reference={deleteTarget?.paymentNumber} consequence="The payment will be cancelled with an audit record. Cash and linked balances will be recalculated when the correction is permitted." minimumReasonLength={12} busy={busy} error={deleteError} onCancel={() => { if (!busy) setDeleteTarget(null); }} onConfirm={deletePayment} />
  </div>;
}
