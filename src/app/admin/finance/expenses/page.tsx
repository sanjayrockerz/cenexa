"use client";

import { useState, useEffect } from "react";
import { Receipt, Plus, Repeat } from "lucide-react";
import { CompanyExpenseEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import { getExpenses, createExpense, CreateExpenseInput } from "@/lib/data/expenses";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<CompanyExpenseEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState<
    "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER"
  >("SOFTWARE");
  const [expDivision, setExpDivision] = useState<"WEB_DEV" | "DIGITAL_MKT" | "SHARED">("SHARED");
  const [vendorName, setVendorName] = useState("");
  const [amountRupees, setAmountRupees] = useState(5000);
  const [paymentMode, setPaymentMode] = useState<"BANK_TRANSFER" | "UPI_QR" | "CASH" | "CARD" | "CHEQUE">("CARD");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    const list = await getExpenses(division);
    setExpenses(list);
  };

  useEffect(() => {
    loadData();
  }, [division]);

  const filtered = expenses.filter((e) => {
    if (categoryFilter !== "ALL" && e.category !== categoryFilter) return false;
    return true;
  });

  const totalExpensePaise = filtered.reduce((acc, curr) => acc + curr.amountPaise, 0);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName) return;

    const payload: CreateExpenseInput = {
      category,
      businessDivision: expDivision,
      vendorName,
      amountPaise: rupeesToPaise(amountRupees),
      paymentMode,
      expenseDate: new Date().toISOString().split("T")[0],
      isRecurring,
      recurringFrequency: isRecurring ? recurringFrequency : undefined,
      notes,
    };

    await createExpense(payload);
    setIsModalOpen(false);
    await loadData();
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <Receipt size={13} />
            <span>FINANCE / OUTFLOWS</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Expense Tracker &amp; Costs</h1>
          <p className="text-xs text-slate-500 mt-1">
            Company expenses across Rent, Software, Agency Ads, Salaries, Tools, and Shared Overhead.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> Add Expense
        </button>
      </div>

      {/* KPI & Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Expenses Recorded</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
            {formatPaise(totalExpensePaise)}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">{filtered.length} expenses in view</div>
        </div>

        {/* Division switch */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Business Division Allocation</div>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold w-full">
            <button
              type="button"
              onClick={() => setDivision("COMBINED")}
              className={`flex-1 py-1 rounded-md text-center ${
                division === "COMBINED" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setDivision("WEB_DEV")}
              className={`flex-1 py-1 rounded-md text-center ${
                division === "WEB_DEV" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Web Dev
            </button>
            <button
              type="button"
              onClick={() => setDivision("DIGITAL_MKT")}
              className={`flex-1 py-1 rounded-md text-center ${
                division === "DIGITAL_MKT" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Digital Mkt
            </button>
          </div>
        </div>

        {/* Category filter */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">Expense Category</div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
          >
            <option value="ALL">All Categories</option>
            <option value="RENT">Rent &amp; Premises</option>
            <option value="SOFTWARE">Software &amp; Cloud</option>
            <option value="OWN_ADS">Agency Advertising</option>
            <option value="TOOLS">Developer &amp; Design Tools</option>
            <option value="SALARIES">Worker Payroll</option>
            <option value="TRAVEL">Travel</option>
            <option value="UTILITIES">Utilities</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/50 text-slate-400 font-semibold text-[11px] border-b border-slate-100">
              <tr>
                <th className="py-2.5 px-3">Expense ID</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Vendor / Payee</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Recurring</th>
                <th className="py-2.5 px-3 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-slate-800">{exp.expenseNumber}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                      {exp.category}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">{exp.vendorName}</td>
                  <td className="py-3 px-3 text-slate-500">{exp.businessDivision.replace("_", " ")}</td>
                  <td className="py-3 px-3 text-slate-500">{exp.expenseDate}</td>
                  <td className="py-3 px-3 text-slate-600">{exp.paymentMode.replace("_", " ")}</td>
                  <td className="py-3 px-3">
                    {exp.isRecurring ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600">
                        <Repeat size={11} /> {exp.recurringFrequency || "Monthly"}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">One-off</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                    {formatPaise(exp.amountPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">Add Company Expense</h2>
            <form onSubmit={handleCreateExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Vendor / Payee</label>
                <input
                  type="text"
                  placeholder="e.g. AWS, Figma, Landlord"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="SOFTWARE">Software &amp; Cloud</option>
                    <option value="RENT">Rent</option>
                    <option value="OWN_ADS">Agency Advertising</option>
                    <option value="TOOLS">Developer Tools</option>
                    <option value="SALARIES">Salaries</option>
                    <option value="UTILITIES">Utilities</option>
                    <option value="TRAVEL">Travel</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Division</label>
                  <select
                    value={expDivision}
                    onChange={(e) => setExpDivision(e.target.value as typeof expDivision)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="SHARED">Shared Overhead</option>
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI_QR">UPI / QR</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="recurringCheck"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="rounded text-[#124BFF]"
                  />
                  <label htmlFor="recurringCheck" className="text-xs text-slate-700 font-medium">
                    Recurring Expense
                  </label>
                </div>
                {isRecurring && (
                  <select
                    value={recurringFrequency}
                    onChange={(e) => setRecurringFrequency(e.target.value as "MONTHLY" | "YEARLY")}
                    className="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. November office lease or subscription"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  className="px-4 py-2 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 rounded-lg"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
