"use client";

import { useEffect, useState } from "react";
import { Repeat, Play, Pause, XCircle, CheckCircle2 } from "lucide-react";
import { formatPaise } from "@/types/admin";
import {
  RecurringExpenseScheduleEntity,
  getRecurringExpenseSchedules,
  runDueRecurringExpensesNow,
  updateRecurringExpenseScheduleStatus,
} from "@/lib/data/expenses";

export function RecurringSchedulesPanel({ onGenerated }: { onGenerated?: () => void }) {
  const [schedules, setSchedules] = useState<RecurringExpenseScheduleEntity[]>([]);
  const [runs, setRuns] = useState<Record<string, unknown>[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await getRecurringExpenseSchedules();
    setSchedules(res.schedules);
    setRuns(res.runs);
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunDue = async () => {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const count = await runDueRecurringExpensesNow();
      setMsg(`Processed due recurring schedules: ${count} unpaid expense obligation(s) generated.`);
      await load();
      onGenerated?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0B1F40] flex items-center gap-2">
            <Repeat size={16} className="text-[#124BFF]" />
            <span>Recurring Expense Schedules (Section 10)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Monthly &amp; yearly schedules generate incurred unpaid obligations without auto-marking paid.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleRunDue}
          className="px-3 py-1.5 rounded-xl bg-[#0B1F40] text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Play size={12} /> {busy ? "Processing..." : "Run Due Schedules"}
        </button>
      </div>

      {msg && <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{msg}</div>}

      {schedules.length === 0 ? (
        <p className="text-xs text-slate-400">No recurring expense schedules configured yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Category / Vendor</th>
                <th className="py-2 pr-3">Frequency</th>
                <th className="py-2 pr-3">Division</th>
                <th className="py-2 pr-3">Next Occurrence</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 text-right">Controls</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((s) => (
                <tr key={s.id} className="border-b border-slate-50">
                  <td className="py-2 pr-3 font-semibold">{s.category} · {s.vendorName || "—"}</td>
                  <td className="py-2 pr-3">{s.frequency} (Day {s.anchorDay})</td>
                  <td className="py-2 pr-3">{s.businessDivision}</td>
                  <td className="py-2 pr-3 font-mono">{s.nextOccurrenceDate}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : s.status === "PAUSED" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right font-mono font-bold">{formatPaise(s.amountPaise)}</td>
                  <td className="py-2 text-right space-x-1">
                    {s.status === "ACTIVE" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateRecurringExpenseScheduleStatus(s.id, "PAUSED");
                          await load();
                        }}
                        className="px-2 py-1 rounded border border-slate-200 text-[11px] inline-flex items-center gap-1"
                      >
                        <Pause size={11} /> Pause
                      </button>
                    )}
                    {s.status === "PAUSED" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateRecurringExpenseScheduleStatus(s.id, "ACTIVE");
                          await load();
                        }}
                        className="px-2 py-1 rounded border border-slate-200 text-[11px] inline-flex items-center gap-1"
                      >
                        <CheckCircle2 size={11} /> Resume
                      </button>
                    )}
                    {s.status !== "CANCELLED" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateRecurringExpenseScheduleStatus(s.id, "CANCELLED");
                          await load();
                        }}
                        className="px-2 py-1 rounded border border-rose-200 text-rose-600 text-[11px] inline-flex items-center gap-1"
                      >
                        <XCircle size={11} /> Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {runs.length > 0 && (
        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
          Recent Execution Runs: {runs.slice(0, 5).map((r) => `${String(r.occurrence_date)} (${String(r.status)})`).join(" · ")}
        </div>
      )}
    </div>
  );
}
