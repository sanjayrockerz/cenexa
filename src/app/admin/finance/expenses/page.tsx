"use client";

import { useState, useEffect, useRef } from "react";
import { Receipt, Plus, Repeat, FileText, Upload, RotateCcw, AlertCircle, X, CheckCircle2 } from "lucide-react";
import { CustomerEntity, ProjectEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import {
  getExpenses,
  createExpense,
  settleExpensePayment,
  reverseExpense,
  type ExtendedExpenseEntity,
  type CreateExpenseInput,
} from "@/lib/data/expenses";
import { getCustomers } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { RecurringSchedulesPanel } from "@/components/admin/expenses/recurring-schedules-panel";
import { ExpenseBudgetsPanel } from "@/components/admin/expenses/expense-budgets-panel";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/admin-controls/payment-methods";
import { paymentMethodLabel } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { buildCsv } from "@/lib/admin-controls/csv";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExtendedExpenseEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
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

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState<
    "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER"
  >("SOFTWARE");
  const [expDivision, setExpDivision] = useState<"WEB_DEV" | "DIGITAL_MKT" | "SHARED">("SHARED");
  const [vendorName, setVendorName] = useState("");
  const [amountRupees, setAmountRupees] = useState(5000);
  const [paymentMode, setPaymentMode] = useState<"BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE">("CARD");
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "INCURRED_UNPAID">("PAID");
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [webDevPercent, setWebDevPercent] = useState(50);
  const [digitalMktPercent, setDigitalMktPercent] = useState(50);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    setError(null);
    try {
      const [list, cusRes, prjRes] = await Promise.all([
        getExpenses(division),
        getCustomers(),
        getProjects({ division: "ALL" }),
      ]);
      setExpenses(list);
      setCustomers(cusRes.customers);
      setProjects(prjRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load expenses.");
    }
  };

  useAdminRefresh(loadData);

  useEffect(() => {
    loadData();
  }, [division]);

  const dateRange = (() => { try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; } catch (err) { return { range: {}, error: err instanceof Error ? err.message : "Invalid date range." }; } })();
  const customerNameById = new Map(customers.map((customer) => [customer.id, customer.companyName]));
  const filtered = expenses.filter((e) => {
    if (dateRange.error) return false;
    if (categoryFilter !== "ALL" && e.category !== categoryFilter) return false;
    if (customerFilter && e.customerId !== customerFilter) return false;
    if (statusFilter !== "ALL" && e.paymentStatus !== statusFilter) return false;
    if (dateRange.range.from && e.expenseDate < dateRange.range.from) return false;
    if (dateRange.range.to && e.expenseDate > dateRange.range.to) return false;
    const q = searchQuery.trim().toLocaleLowerCase();
    if (q && ![e.expenseNumber, e.vendorName, e.category, e.businessDivision, e.projectName, customerNameById.get(e.customerId || ""), e.referenceNumber].some((v) => v?.toLocaleLowerCase().includes(q))) return false;
    return true;
  });

  const exportFiltered = () => {
    if (dateRange.error) return;
    const csv = buildCsv([
      ["Expense Reference", "Date Incurred", "Vendor", "Category", "Division", "Customer", "Project", "Payment Status", "Payment Method", "Amount (INR)", "Paid (INR)", "Outstanding (INR)"],
      ...filtered.map((expense) => [expense.expenseNumber, expense.expenseDate, expense.vendorName, expense.category, expense.businessDivision, customerNameById.get(expense.customerId || "") || "", expense.projectName || "", expense.paymentStatus, paymentMethodLabel(expense.paymentMode), (expense.amountPaise / 100).toFixed(2), (expense.paidPaise / 100).toFixed(2), ((expense.amountPaise - expense.paidPaise) / 100).toFixed(2)]),
    ]);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "cenexa-expenses-filtered.csv"; anchor.click(); URL.revokeObjectURL(url);
  };

  // Reconciled division total: shared expenses use their configured allocation %!
  const allocatedExpensePaise = filtered
    .filter((e) => e.paymentStatus !== "REVERSED")
    .reduce((acc, curr) => {
      if (division === "COMBINED" || curr.businessDivision !== "SHARED") {
        return acc + curr.amountPaise;
      }
      const pct = division === "WEB_DEV" ? curr.sharedWebDevPercent : curr.sharedDigitalMktPercent;
      return acc + Math.round((curr.amountPaise * pct) / 100);
    }, 0);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      let receiptPath: string | undefined;
      if (receiptFile) {
        const fd = new FormData();
        fd.set("file", receiptFile);
        const upRes = await fetch("/api/admin/expenses/receipt", { method: "POST", body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok) {
          throw new Error(upJson.error || "Receipt upload failed.");
        }
        receiptPath = upJson.path;
      }

      const payload: CreateExpenseInput = {
        category,
        businessDivision: expDivision,
        vendorName,
        amountPaise: rupeesToPaise(amountRupees),
        paymentMode,
        paymentStatus,
        expenseDate: new Date().toISOString().split("T")[0],
        isRecurring,
        recurringFrequency: isRecurring ? recurringFrequency : undefined,
        customerId: customerId || undefined,
        projectId: projectId || undefined,
        referenceNumber: referenceNumber || undefined,
        sharedWebDevPercent: expDivision === "SHARED" ? webDevPercent : 0,
        sharedDigitalMktPercent: expDivision === "SHARED" ? digitalMktPercent : 0,
        receiptPath,
        notes,
        idempotencyKey: createRequestKey.current || (createRequestKey.current = crypto.randomUUID()),
      };

      const savedExp = await createExpense(payload);
      createRequestKey.current = null;
      if (savedExp?.id && Object.keys(customFields).length > 0) {
        await saveCustomFieldValues("EXPENSE", savedExp.id, customFields);
      }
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
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Expense Tracker &amp; Costs</h1>
          <p className="text-xs text-slate-500 mt-1">
            Project-linked costs, reconciled shared-overhead allocations, and private Supabase receipt storage.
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
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search expense, vendor, customer, project or reference…"
        datePreset={datePreset}
        onDatePresetChange={(preset) => { setDatePreset(preset); if (preset !== "CUSTOM") { const range = normalizeAdminDateRange(preset); setDateFrom(range.from || ""); setDateTo(range.to || ""); } }}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); }}
        onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); }}
        customers={customers.map((customer) => ({ id: customer.id, code: customer.code, name: customer.companyName }))}
        customerId={customerFilter}
        onCustomerChange={setCustomerFilter}
        division={division}
        onDivisionChange={setDivision}
        status={statusFilter}
        statuses={[{ value: "PAID", label: "Paid" }, { value: "INCURRED_UNPAID", label: "Unpaid" }, { value: "PART_PAID", label: "Part Paid" }, { value: "REVERSED", label: "Reversed" }]}
        onStatusChange={setStatusFilter}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setCustomerFilter(""); setDivision("COMBINED"); setStatusFilter("ALL"); setCategoryFilter("ALL"); }}
        onExport={exportFiltered}
      >
        <label><span className="sr-only">Expense category</span><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">All Categories</option>{["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"].map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
      </AdminFilterToolbar>
      {dateRange.error && <p role="alert" className="text-xs font-medium text-rose-700">{dateRange.error}</p>}

      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="text-[11px] font-semibold text-slate-400">Reconciled Allocated Expenses ({division})</div>
        <div className="text-2xl font-black text-[#0B1F40] mt-1">{formatPaise(allocatedExpensePaise)}</div>
      </div>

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
                  <p className="text-slate-500">No expenses recorded yet.</p>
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
                      {exp.category} {exp.isRecurring && <Repeat size={11} className="text-[#124BFF]" />}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold">{exp.businessDivision}</p>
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
                      {exp.paymentStatus}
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Record Business Expense</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    {["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"].map((c) => (
                      <option key={c} value={c}>{c}</option>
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
                    <option value="WEB_DEV">WEB_DEV</option>
                    <option value="DIGITAL_MKT">DIGITAL_MKT</option>
                    <option value="SHARED">SHARED</option>
                  </select>
                </div>
              </div>

              {expDivision === "SHARED" && (
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-blue-50/70 border border-blue-100">
                  <div>
                    <label className="block font-semibold text-blue-900 mb-1">Web Dev Share (%)</label>
                    <NumericInput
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
                <input
                  type="text"
                  required
                  placeholder="Vendor / Payee Name *"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <NumericInput
                  required
                  min={1}
                  placeholder="Amount (₹) *"
                  value={amountRupees}
                  onValueChange={setAmountRupees}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
              </div>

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
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                  />
                  <span>Recurring Expense</span>
                </label>
                {isRecurring && (
                  <select
                    value={recurringFrequency}
                    onChange={(e) => setRecurringFrequency(e.target.value as "MONTHLY" | "YEARLY")}
                    className="h-8 px-2 rounded border border-slate-200 bg-white"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                )}
              </div>

              <textarea
                rows={2}
                placeholder="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />

              <DynamicCustomFields
                targetModule="EXPENSE"
                values={customFields}
                onChange={setCustomFields}
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <RecurringSchedulesPanel onGenerated={loadData} />
      <ExpenseBudgetsPanel />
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
