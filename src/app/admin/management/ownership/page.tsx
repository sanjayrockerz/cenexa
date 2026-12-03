"use client";

import { useEffect, useState, useTransition } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { getCustomers } from "@/lib/data/customers";
import { getWorkers } from "@/lib/data/workers";
import { getCustomerResponsibilityHistory, reassignCustomerResponsibility } from "@/lib/data/agreements";
import type { CustomerEntity, WorkerEntity } from "@/types/admin";
import { History, UserRoundCheck } from "lucide-react";

type Responsibility = "ACCOUNT_MANAGER" | "SALES_REPRESENTATIVE" | "ACQUISITION_OWNER";

export default function OwnershipPage() {
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [selected, setSelected] = useState<CustomerEntity | null>(null);
  const [type, setType] = useState<Responsibility>("ACCOUNT_MANAGER");
  const [worker, setWorker] = useState("");
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState<Record<string, unknown>[]>([]);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  async function load() {
    const [{ customers: nextCustomers }, nextWorkers] = await Promise.all([
      getCustomers({ status: "ALL", limit: 1000 }),
      getWorkers({ status: "ACTIVE" }),
    ]);
    setCustomers(nextCustomers);
    setWorkers(nextWorkers);
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!selected) { setHistory([]); return; }
    void getCustomerResponsibilityHistory(selected.id).then(setHistory);
  }, [selected]);

  const assign = () => {
    if (!selected || !worker) return;
    startTransition(async () => {
      const result = await reassignCustomerResponsibility(selected.id, type, worker, reason);
      if (!result.success) { setMessage(result.error || "Reassignment failed."); return; }
      setMessage("Responsibility reassigned and recorded in history.");
      setReason("");
      await load();
      setHistory(await getCustomerResponsibilityHistory(selected.id));
    });
  };

  return <AdminModulePage title="Customer ownership" description="Reassign accountable owners with an immutable responsibility history." badge="MANAGEMENT / OWNERSHIP" stats={[{ label: "Customers", value: String(customers.length) }, { label: "Active workers", value: String(workers.length) }, { label: "Audit trail", value: "Enabled" }]}>
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-400"><tr><th className="px-3 py-3">Customer</th><th className="px-3 py-3">Account manager</th><th className="px-3 py-3">Sales rep</th><th className="px-3 py-3" /></tr></thead><tbody className="divide-y divide-slate-100">{customers.map((c) => <tr key={c.id} className={selected?.id === c.id ? "bg-blue-50" : ""}><td className="px-3 py-3"><div className="font-semibold text-slate-900">{c.companyName}</div><div className="font-mono text-[10px] text-slate-400">{c.code}</div></td><td className="px-3 py-3 text-slate-600">{workers.find((w) => w.id === c.accountManagerId)?.fullName || "Unassigned"}</td><td className="px-3 py-3 text-slate-600">{workers.find((w) => w.id === c.salesRepresentativeId)?.fullName || "Unassigned"}</td><td className="px-3 py-3 text-right"><button type="button" onClick={() => setSelected(c)} className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] font-bold text-white">Manage</button></td></tr>)}</tbody></table>
      </div>
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 text-sm font-black text-slate-900"><UserRoundCheck size={16} className="text-[#124BFF]" /> {selected ? selected.companyName : "Select a customer"}</div>
        {selected && <><label className="block text-xs font-semibold text-slate-700">Responsibility<select value={type} onChange={(e) => setType(e.target.value as Responsibility)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2"><option value="ACCOUNT_MANAGER">Account manager</option><option value="SALES_REPRESENTATIVE">Sales representative</option><option value="ACQUISITION_OWNER">Acquisition owner</option></select></label><label className="block text-xs font-semibold text-slate-700">New active worker<select value={worker} onChange={(e) => setWorker(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2"><option value="">Select worker</option>{workers.map((w) => <option key={w.id} value={w.id}>{w.fullName} · {w.code}</option>)}</select></label><label className="block text-xs font-semibold text-slate-700">Reason<input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2" placeholder="Coverage change, leave, territory..." /></label><button type="button" disabled={pending || !worker} onClick={assign} className="rounded-lg bg-[#124BFF] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{pending ? "Saving..." : "Reassign and audit"}</button>{message && <p className="text-xs text-emerald-700">{message}</p>}<div className="border-t border-slate-100 pt-4"><div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800"><History size={14} /> History</div><div className="space-y-2">{history.length === 0 ? <p className="text-xs text-slate-400">No responsibility changes recorded.</p> : history.map((item) => <div key={String(item.id)} className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600"><span className="font-bold">{String(item.responsibility_type)}</span> · {String(item.created_at)}<div>{String(item.reason || "No reason provided")}</div></div>)}</div></div></>}
      </div>
    </div>
  </AdminModulePage>;
}
