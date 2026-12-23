"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Receipt, Plus, Repeat, FileText, Upload, RotateCcw, AlertCircle, X, CheckCircle2 } from "lucide-react";
import { CustomerEntity, ProjectEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import {
  getExpensePage,
  getExpenseSummary,
  getExpensesForExport,
  createExpense,
  settleExpensePayment,
  reverseExpense,
  type ExtendedExpenseEntity,
  type CreateExpenseInput,
} from "@/lib/data/expenses";
import { getCustomersForExport } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/admin-controls/payment-methods";
import { paymentMethodLabel } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExtendedExpenseEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({ incurredPaise: 0, paidPaise: 0, payablePaise: 0 });
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const listRequest = useRef(0);
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [reverseTarget, setReverseTarget] = useState<ExtendedExpenseEntity | null>(null);
  const [reverseError, setReverseError] = useState("");
  const [reverseBusy, setReverseBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const createRequestKey = useRef<string | null>(null);
  const uploadedReceiptPath = useRef<string | undefined>(undefined);
  const [savedExpenseId, setSavedExpenseId] = useState<string | null>(null);
  const pendingExpensePayload = useRef<CreateExpenseInput | null>(null);
  const [requestStarted, setRequestStarted] = useState(false);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState<
    "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER"
  >("SOFTWARE");
  const [expDivision, setExpDivision] = useState<"WEB_DEV" | "DIGITAL_MKT" | "SHARED">("SHARED");
  const [vendorName, setVendorName] = useState("");
  const [amountRupees, setAmountRupees] = useState(5000);
  const [expenseDate, setExpenseDate] = useState(() => normalizeAdminDateRange("TODAY").from || "");
  const [paymentMode, setPaymentMode] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "INCURRED_UNPAID">("PAID");
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [webDevPercent, setWebDevPercent] = useState(50);
  const [digitalMktPercent, setDigitalMktPercent] = useState(50);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");

  const dateRange = useMemo(() => { try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; } catch (err) { return { range: {}, error: err instanceof Error ? err.message : "Invalid date range." }; } }, [datePreset, dateFrom, dateTo]);
  const fetchExpenses = async () => {
    const request = ++listRequest.current;
    if (dateRange.error) { setListError(dateRange.error); setListLoading(false); return; }
    if (searchQuery !== debouncedSearch) { setListLoading(true); return; }
    setListLoading(true);
    try {
      const filters = { division, customerId: customerFilter || undefined, category: categoryFilter as "ALL" | "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER", status: statusFilter as "ALL" | "PAID" | "INCURRED_UNPAID" | "PART_PAID" | "REVERSED", query: debouncedSearch, dateFrom: dateRange.range.from, dateTo: dateRange.range.to };
      const [result, totals] = await Promise.all([getExpensePage({ ...filters, page, limit: 20 }), getExpenseSummary(filters)]);
      if (request !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setExpenses(result.expenses); setTotal(result.total); setTotalPages(result.totalPages); setSummary(totals); setListError("");
    } catch (err) { if (request === listRequest.current) setListError(err instanceof Error ? err.message : "Failed to load expenses."); }
    finally { if (request === listRequest.current) setListLoading(false); }
  };
  const loadLookups = async () => {
    try {
      const [cusRes, prjRes] = await Promise.all([getCustomersForExport({ status: "ALL" }), getProjects({ division: "ALL" })]);
      setCustomers(cusRes);
      setProjects(prjRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load expenses.");
    }
  };

  const loadData = async () => { await Promise.all([loadLookups(), fetchExpenses()]); };

  useAdminRefresh(loadData);

  useEffect(() => {
    void loadLookups();
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedSearch(searchQuery), 300); return () => window.clearTimeout(timer); }, [searchQuery]);
  useEffect(() => { void fetchExpenses(); return () => { listRequest.current += 1; }; }, [division, customerFilter, categoryFilter, statusFilter, searchQuery, debouncedSearch, dateRange, page]);

  const searchPending = searchQuery !== debouncedSearch;
  const filtered = listLoading || listError || searchPending ? [] : expenses;
  const allocatedAmount = (expense: ExtendedExpenseEntity) => {
    if (expense.paymentStatus === "REVERSED") return 0;
    if (division === "COMBINED" || expense.businessDivision !== "SHARED") return expense.amountPaise;
    const pct = division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent;
    return Math.round(expense.amountPaise * pct / 100);
  };

  const exportFiltered = (format: ReportFormat) => { void (async () => {
    if (dateRange.error) { setListError(dateRange.error); return; }
    try {
      const rows = await getExpensesForExport({ division, customerId: customerFilter || undefined, category: categoryFilter as "ALL" | "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER", status: statusFilter as "ALL" | "PAID" | "INCURRED_UNPAID" | "PART_PAID" | "REVERSED", query: searchQuery, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
      await downloadReport("cenexa-expenses-filtered", [["Expense Reference", "Date Incurred", "Vendor", "Category", "Division", "Customer", "Project", "Payment Status", "Payment Method", "Original amount (INR)", "Allocated amount for selected division (INR)", "Paid (INR)", "Outstanding (INR)"], ...rows.map((expense) => [expense.expenseNumber, expense.expenseDate, expense.vendorName, expense.category.replaceAll("_", " "), expense.businessDivision === "WEB_DEV" ? "Web Development" : expense.businessDivision === "DIGITAL_MKT" ? "Digital Marketing" : "Shared", expense.customerName || "", expense.projectName || "", expense.paymentStatus.replaceAll("_", " "), paymentMethodLabel(expense.paymentMode), expense.amountPaise / 100, allocatedAmount(expense) / 100, expense.paidPaise / 100, expense.paymentStatus === "REVERSED" ? 0 : Math.max(0, expense.amountPaise - expense.paidPaise) / 100])], format);
    } catch (err) { setListError(err instanceof Error ? err.message : "Failed to export expenses."); }
  })(); };

  // Reconciled division total: shared expenses use their configured allocation %!

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      let receiptPath = uploadedReceiptPath.current;
      if (receiptFile && !receiptPath && !savedExpenseId) {
        const fd = new FormData();
        fd.set("file", receiptFile);
        const upRes = await fetch("/api/admin/expenses/receipt", { method: "POST", body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok) {
          throw new Error(upJson.error || "Receipt upload failed.");
        }
        receiptPath = upJson.path;
        uploadedReceiptPath.current = receiptPath;
      }

      const payload: CreateExpenseInput = pendingExpensePayload.current || {
        category,
        businessDivision: expDivision,
        vendorName,
        amountPaise: rupeesToPaise(amountRupees),
        paymentMode,
        paymentStatus,
        expenseDate,
        isRecurring: false,
        customerId: customerId || undefined,
        projectId: projectId || undefined,
        referenceNumber: referenceNumber || undefined,
        sharedWebDevPercent: expDivision === "SHARED" ? webDevPercent : 0,
        sharedDigitalMktPercent: expDivision === "SHARED" ? digitalMktPercent : 0,
        receiptPath,
        notes,
        idempotencyKey: createRequestKey.current || (createRequestKey.current = crypto.randomUUID()),
      };

      pendingExpensePayload.current = payload;
      setRequestStarted(true);
      const expenseId = savedExpenseId || (await createExpense(payload))?.id;
      if (!expenseId) throw new Error("The expense could not be confirmed. Check the expense list before retrying.");
      setSavedExpenseId(expenseId);
      if (Object.keys(customFields).length > 0) {
        await saveCustomFieldValues("EXPENSE", expenseId, customFields);
      }
      createRequestKey.current = null;
      uploadedReceiptPath.current = undefined;
      pendingExpensePayload.current = null;
      setRequestStarted(false);
      setSavedExpenseId(null);
      setIsModalOpen(false);
      setVendorName("");
      setReceiptFile(null);
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expense.");
    } finally {
      setSubmitting(false);
    }
  };

  const startAnotherExpense = () => {
    if (submitting || !window.confirm("Check the expense list and audit history first. The previous request may already have created an expense. Start a separate expense anyway?")) return;
    createRequestKey.current = null;
    uploadedReceiptPath.current = undefined;
    pendingExpensePayload.current = null;
    setRequestStarted(false);
    setSavedExpenseId(null);
    setReceiptFile(null);
    setVendorName("");
    setAmountRupees(0);
    setExpenseDate(normalizeAdminDateRange("TODAY").from || "");
    setNotes("");
    setReferenceNumber("");
    setCustomerId("");
    setProjectId("");
    setCustomFields({});
    setError(null);
  };

  const handleViewReceipt = async (path: string) => {
    setError(null);
    const res = await fetch(`/api/admin/expenses/receipt?path=${encodeURIComponent(path)}`);
    const json = await res.json();
    if (!res.ok || !json.signedUrl) {
      setError(json.error || "Failed to retrieve private receipt.");
      return;
    }
    window.open(json.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleReverse = async (reason?: string) => {
    if (!reverseTarget || !reason || reverseBusy) return;
    setReverseBusy(true);
    try {
      await reverseExpense(reverseTarget.id, reason);
      setReverseTarget(null);
      await loadData();
    } catch (err) {
      setReverseError(err instanceof Error ? err.message : "Failed to reverse expense.");
    } finally { setReverseBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <Receipt size={13} />
            <span>FINANCE / OUTFLOWS</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Expenses</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage business expenses, payments and receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all cursor-pointer"
        >
          <Plus size={15} /> Add Expense
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <AdminFilterToolbar
        showCustomerFilter
        hasAdditionalFilters={categoryFilter !== "ALL"}
        search={searchQuery}
        onSearchChange={(value) => { if (value !== searchQuery) { listRequest.current += 1; setListLoading(true); } setSearchQuery(value); setPage(1); }}
        searchPlaceholder="Search expense, vendor, customer, project or reference…"
        datePreset={datePreset}
        onDatePresetChange={(preset) => { setDatePreset(preset); setPage(1); if (preset !== "CUSTOM") { const range = normalizeAdminDateRange(preset); setDateFrom(range.from || ""); setDateTo(range.to || ""); } }}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); setPage(1); }}
        onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); setPage(1); }}
        customers={customers.map((customer) => ({ id: customer.id, code: customer.code, name: customer.companyName }))}
        customerId={customerFilter}
        onCustomerChange={(value) => { setCustomerFilter(value); setPage(1); }}
        division={division}
        onDivisionChange={(value) => { setDivision(value); setPage(1); }}
        status={statusFilter}
        statuses={[{ value: "PAID", label: "Paid" }, { value: "INCURRED_UNPAID", label: "Unpaid" }, { value: "PART_PAID", label: "Part Paid" }, { value: "REVERSED", label: "Reversed" }]}
        onStatusChange={(value) => { setStatusFilter(value); setPage(1); }}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setCustomerFilter(""); setDivision("COMBINED"); setStatusFilter("ALL"); setCategoryFilter("ALL"); setPage(1); }}
        onExport={exportFiltered}
      >
        <label><span className="sr-only">Expense category</span><select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">All Categories</option>{["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"].map((category) => <option key={category} value={category}>{category.replaceAll("_", " ")}</option>)}</select></label>
      </AdminFilterToolbar>
      {listError && <p role="alert" className="text-xs font-medium text-rose-700">{listError}</p>}

      <section aria-label="Expense totals for all matching records" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([
          ["Incurred", summary.incurredPaise, "bg-[#fff0e3]"],
          ["Paid", summary.paidPaise, "bg-[#e5f8ef]"],
          ["Payable", summary.payablePaise, "bg-[#efe8ff]"],
        ] as const).map(([label, amount, tone]) => <div key={label} className={`rounded-xl p-4 ${tone}`}><p className="text-xs font-semibold text-slate-600">{label} · matching records</p><p className="mt-2 text-2xl font-bold tabular-nums text-[#0B1F40]">{listLoading || listError || searchPending ? "—" : formatPaise(amount)}</p></div>)}
      </section>
      <p className="text-xs text-slate-500">{listLoading || searchPending ? "Loading expenses…" : listError ? "Expense totals unavailable." : `${total} matching expenses across all pages.`}</p>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase">
              <th className="py-3 px-4">Code / Date</th>
              <th className="py-3 px-4">Vendor &amp; Category</th>
              <th className="py-3 px-4">Division / Allocation</th>
              <th className="py-3 px-4">Customer / Project</th>
              <th className="py-3 px-4">Amount &amp; Status</th>
              <th className="py-3 px-4 text-right">Receipt / Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center space-y-3">
                  <p className="text-slate-500">{listLoading || searchPending ? "Loading expenses…" : listError ? "Expenses could not be loaded." : "No expenses match the current filters."}</p>
                  <div>
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(true)}
                      className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                    >
                      + Record First Expense
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4">
                    <p className="font-mono font-bold text-[#0B1F40]">{exp.expenseNumber}</p>
                    <p className="text-[11px] text-slate-400">{exp.expenseDate}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-800">{exp.vendorName}</p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1">
                      {exp.category.replaceAll("_", " ")} {exp.isRecurring && <Repeat size={11} className="text-[#124BFF]" />}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold">{exp.businessDivision === "WEB_DEV" ? "Web Development" : exp.businessDivision === "DIGITAL_MKT" ? "Digital Marketing" : "Shared"}</p>
                    {exp.businessDivision === "SHARED" && (
                      <p className="text-[10px] text-slate-500">
                        Web {exp.sharedWebDevPercent}% / Mkt {exp.sharedDigitalMktPercent}%
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-slate-700">{exp.customerName || "—"}</p>
                    <p className="text-[11px] text-slate-400">{exp.projectName || "Overhead"}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-mono font-bold text-[#0B1F40]">{formatPaise(exp.amountPaise)}</p>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {exp.paymentStatus.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    {exp.receiptPath && (
                      <button
                        type="button"
                        onClick={() => handleViewReceipt(exp.receiptPath!)}
                        className="inline-flex items-center gap-1 text-[#124BFF] font-bold hover:underline cursor-pointer"
                      >
                        <FileText size={12} /> Receipt
                      </button>
                    )}
                    {(exp.paymentStatus === "INCURRED_UNPAID" || exp.paymentStatus === "PART_PAID") && (
                      <button
                        type="button"
                        onClick={async () => {
                          const remRupees = ((exp.amountPaise - exp.paidPaise) / 100).toFixed(2);
                          const amtStr = window.prompt(`Enter payment amount in ₹ (Remaining: ₹${remRupees})`, remRupees);
                          if (!amtStr) return;
                          const amtPaise = rupeesToPaise(Number(amtStr));
                          if (!amtPaise || amtPaise <= 0) return;
                          try {
                            await settleExpensePayment(exp.id, amtPaise, exp.paymentMode || "BANK_TRANSFER");
                            await loadData();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Failed to settle expense payment.");
                          }
                        }}
                        className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline cursor-pointer"
                      >
                        <CheckCircle2 size={12} /> Settle
                      </button>
                    )}
                    {exp.paymentStatus !== "REVERSED" && (
                      <button
                        type="button"
                        onClick={() => { setReverseError(""); setReverseTarget(exp); }}
                        className="inline-flex items-center gap-1 text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        <RotateCcw size={12} /> Reverse
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || listLoading || searchPending} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || listLoading || searchPending} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>

      {isModalOpen && (
        <AdminDialog open onClose={() => { if (!submitting) setIsModalOpen(false); }} size="large" label="Record business expense">
            <div className="admin-dialog__header">
              <h3 className="text-sm font-bold text-[#0B1F40]">Record Business Expense</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} disabled={submitting} aria-label="Close expense form" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateExpense} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3 text-xs">
              {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{error}{savedExpenseId ? " The expense was saved. Retry to save the remaining details." : " If the request may have completed, retry this form or check the expense list before starting another."}</p>}
              {requestStarted && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">{savedExpenseId ? "This expense was recorded. Retry to finish saving its additional details." : "The result of the previous request is not yet confirmed. Its details are locked; retry the same request or check the expense list and audit history before starting another."}<button type="button" disabled={submitting} onClick={startAnotherExpense} className="ml-2 font-bold underline">Start a separate expense</button></div>}
              <fieldset disabled={requestStarted} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    {["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"].map((c) => (
                      <option key={c} value={c}>{c.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Division *</label>
                  <select
                    value={expDivision}
                    onChange={(e) => setExpDivision(e.target.value as typeof expDivision)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="WEB_DEV">Web Development</option>
                    <option value="DIGITAL_MKT">Digital Marketing</option>
                    <option value="SHARED">Shared</option>
                  </select>
                </div>
              </div>

              {expDivision === "SHARED" && (
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-blue-50/70 border border-blue-100">
                  <div>
                    <label className="block font-semibold text-blue-900 mb-1">Web Dev Share (%)</label>
                    <NumericInput
                      fieldSize="compact"
                      min={0}
                      max={100}
                      value={webDevPercent}
                      onValueChange={(v) => {
                        setWebDevPercent(v);
                        setDigitalMktPercent(Math.max(0, 100 - v));
                      }}
                      className="w-full h-8 px-2 rounded border border-blue-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-blue-900 mb-1">Digital Mkt Share (%)</label>
                    <NumericInput
                      fieldSize="compact"
                      min={0}
                      max={100}
                      value={digitalMktPercent}
                      onValueChange={(v) => {
                        setDigitalMktPercent(v);
                        setWebDevPercent(Math.max(0, 100 - v));
                      }}
                      className="w-full h-8 px-2 rounded border border-blue-200 bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label>Vendor / payee *<input
                  type="text"
                  required
                  placeholder="Vendor / Payee Name *"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                /></label>
                <label>Amount (₹) *<NumericInput
                  required
                  min={1}
                  placeholder="Amount (₹) *"
                  value={amountRupees}
                  onValueChange={setAmountRupees}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                /></label>
              </div>

              <label className="block">Expense date *<input type="date" required value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3" /></label>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="PAID">Paid Immediately</option>
                  <option value="INCURRED_UNPAID">Incurred (Unpaid Payable)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">No Customer Linkage</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.companyName}</option>
                  ))}
                </select>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">No Project Linkage</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Reference / Bill No."
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <label className="flex items-center gap-2 h-9 px-3 rounded-lg border border-dashed border-slate-300 cursor-pointer text-slate-600">
                  <Upload size={14} />
                  <span className="truncate">{receiptFile ? receiptFile.name : "Upload Private Receipt (PDF/IMG)"}</span>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => { uploadedReceiptPath.current = undefined; setReceiptFile(e.target.files?.[0] || null); }}
                  />
                </label>
              </div>

              <textarea
                rows={2}
                placeholder="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />

              </fieldset>
              <DynamicCustomFields
                targetModule="EXPENSE"
                values={customFields}
                onChange={setCustomFields}
              />

              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                >
                  {submitting ? "Saving..." : requestStarted ? "Retry saving" : "Save Expense"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}

      <ConfirmActionDialog
        open={Boolean(reverseTarget)}
        action="Reverse"
        recordName="expense"
        reference={reverseTarget ? `${reverseTarget.expenseNumber} · ${reverseTarget.vendorName} · ${formatPaise(reverseTarget.amountPaise)}` : undefined}
        consequence="This records an audited reversal. The original expense and receipt remain in the ledger."
        busy={reverseBusy}
        error={reverseError}
        onCancel={() => { if (!reverseBusy) setReverseTarget(null); }}
        onConfirm={handleReverse}
      />
    </div>
  );
}
