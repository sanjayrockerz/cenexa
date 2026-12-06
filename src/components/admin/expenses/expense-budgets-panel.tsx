"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import {
  deleteExpenseBudget,
  getExpenseBudgets,
  type ExpenseBudgetRow,
} from "@/lib/data/expenses";
import { upsertExpenseBudget } from "@/lib/data/detailed-reports";
import { formatPaise, rupeesToPaise } from "@/types/admin";
import { NumericInput } from "@/components/ui/numeric-input";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";

const CATEGORIES = ["RENT", "SOFTWARE", "OWN_ADS", "TRAVEL", "UTILITIES", "SALARIES", "TOOLS", "OTHER"];
const DIVISIONS = ["COMBINED", "WEB_DEV", "DIGITAL_MKT", "SHARED"] as const;

export function ExpenseBudgetsPanel() {
  const [budgets, setBudgets] = useState<ExpenseBudgetRow[]>([]);
  const [periodFilter, setPeriodFilter] = useState(new Date().toISOString().slice(0, 7));
  const [divisionFilter, setDivisionFilter] = useState<"ALL" | (typeof DIVISIONS)[number]>("ALL");
  const [category, setCategory] = useState("SOFTWARE");
  const [businessDivision, setBusinessDivision] = useState<(typeof DIVISIONS)[number]>("COMBINED");
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7));
  const [budgetRupees, setBudgetRupees] = useState(20000);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseBudgetRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(async () => {
    const rows = await getExpenseBudgets({
      periodMonth: periodFilter || undefined,
      division: divisionFilter,
    });
    setBudgets(rows);
  }, [divisionFilter, periodFilter]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load budgets."));
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await upsertExpenseBudget({
        category,
        businessDivision,
        periodMonth,
        budgetPaise: rupeesToPaise(budgetRupees),
      });
      setNotice(`Saved ${category} (${businessDivision}) budget for ${periodMonth}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save budget.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(reason?: string) {
    if (!deleteTarget || !reason || deleteBusy) return;
    setDeleteBusy(true); setDeleteError("");
    try {
      await deleteExpenseBudget(deleteTarget.id, reason);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not remove the budget.");
    } finally { setDeleteBusy(false); }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0B1F40]">Expense Budgets &amp; Variance Tracking</h3>
          <p className="text-xs text-slate-500">
            Planning targets compared against actual non-reversed expenses (does not record cash transactions).
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input
            type="month"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            aria-label="Filter budgets by period"
            className="h-8 px-2 rounded-lg border border-slate-200 bg-white"
          />
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value as typeof divisionFilter)}
            aria-label="Filter budgets by division"
            className="h-8 px-2 rounded-lg border border-slate-200 bg-white"
          >
            <option value="ALL">All Divisions</option>
            {DIVISIONS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">{error}</div>}
      {notice && <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">{notice}</div>}

      <form onSubmit={handleSave} className="grid sm:grid-cols-5 gap-2 items-end text-xs p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Period</label>
          <input
            type="month"
            required
            value={periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value)}
            className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Division</label>
          <select
            value={businessDivision}
            onChange={(e) => setBusinessDivision(e.target.value as (typeof DIVISIONS)[number])}
            className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white"
          >
            {DIVISIONS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Approved Budget (₹)</label>
          <NumericInput
            min={0}
            required
            value={budgetRupees}
            onValueChange={setBudgetRupees}
            className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-8 px-3 rounded-lg bg-[#124BFF] text-white font-bold flex items-center justify-center gap-1 disabled:opacity-50"
        >
          <Plus size={13} /> {saving ? "Saving..." : "Save Budget"}
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100">
              <th className="py-2 pr-3">Period</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Division</th>
              <th className="py-2 pr-3 text-right">Budget</th>
              <th className="py-2 pr-3 text-right">Actual</th>
              <th className="py-2 pr-3 text-right">Remaining / Variance</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {budgets.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-400">
                  No budgets configured for the selected period/division.
                </td>
              </tr>
            ) : (
              budgets.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 pr-3 font-mono">{b.periodMonth}</td>
                  <td className="py-2 pr-3 font-semibold text-slate-800">{b.category}</td>
                  <td className="py-2 pr-3">{b.businessDivision}</td>
                  <td className="py-2 pr-3 text-right font-mono font-semibold">{formatPaise(b.budgetPaise)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{formatPaise(b.actualPaise)}</td>
                  <td className={`py-2 pr-3 text-right font-mono font-bold ${b.isOverBudget ? "text-rose-600" : "text-emerald-700"}`}>
                    {b.isOverBudget ? `-${formatPaise(Math.abs(b.variancePaise))}` : formatPaise(b.remainingPaise)}
                  </td>
                  <td className="py-2 pr-3">
                    {b.isOverBudget ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                        <AlertTriangle size={11} /> OVER BUDGET
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                        <CheckCircle2 size={11} /> ON TRACK
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setPeriodMonth(b.periodMonth);
                        setCategory(b.category);
                        setBusinessDivision(b.businessDivision);
                        setBudgetRupees(b.budgetPaise / 100);
                      }}
                      className="text-[#124BFF] font-semibold hover:underline mr-2"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDeleteError(""); setDeleteTarget(b); }}
                      className="text-rose-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        action="Remove"
        recordName="expense budget"
        reference={deleteTarget ? `${deleteTarget.category} · ${deleteTarget.businessDivision} · ${deleteTarget.periodMonth} · ${formatPaise(deleteTarget.budgetPaise)}` : undefined}
        consequence="This removes a planning target and its variance row. It does not change company expenses or cash transactions. The reason will be stored in the audit log."
        busy={deleteBusy}
        error={deleteError}
        onCancel={() => { if (!deleteBusy) setDeleteTarget(null); }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
