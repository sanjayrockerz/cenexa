"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, Shield, UserCheck, UserX, Mail } from "lucide-react";
import { WorkerEntity } from "@/types/admin";
import {
  WorkerAccountEntity,
  WorkerPermissions,
  createWorkerLoginAccount,
  getWorkerAccountsAdmin,
  getWorkerLoginEventsAdmin,
  sendWorkerPasswordReset,
  toggleWorkerAccountStatus,
  updateWorkerAccountPermissions,
} from "@/lib/auth/worker-auth";

export function WorkerAccountsPanel({ workers }: { workers: WorkerEntity[] }) {
  const [accounts, setAccounts] = useState<WorkerAccountEntity[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [canViewOwnComp, setCanViewOwnComp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      const [accs, evs] = await Promise.all([getWorkerAccountsAdmin(), getWorkerLoginEventsAdmin(25)]);
      setAccounts(accs);
      setEvents(evs);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load worker accounts.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const unprovisioned = workers.filter(
    (w) => w.status === "ACTIVE" && !accounts.some((a) => a.workerId === w.id)
  );

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkerId || busy) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await createWorkerLoginAccount({
        workerId: selectedWorkerId,
        email,
        temporaryPassword: password,
        permissions: {
          canViewProjects: true,
          canViewLeads: false,
          canViewMeetings: false,
          canUpdateTaskStatus: true,
          canViewOwnCompensation: canViewOwnComp,
        },
      });
      setEmail("");
      setPassword("");
      setSelectedWorkerId("");
      setMsg("Worker login provisioned with least-privilege permissions.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Provisioning failed.");
    } finally {
      setBusy(false);
    }
  };

  const togglePerm = async (acc: WorkerAccountEntity, key: keyof WorkerPermissions) => {
    const next = { ...acc.permissions, [key]: !acc.permissions[key] };
    await updateWorkerAccountPermissions(acc.id, next);
    await load();
  };

  return (
    <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0B1F40] flex items-center gap-2">
            <KeyRound size={16} className="text-[#124BFF]" />
            <span>Worker Accounts</span>
          </h3>
          <p className="text-xs text-slate-500">
            Manage worker access to assigned projects and approved personal compensation.
          </p>
        </div>
        <Link href="/worker" className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Open Worker Portal
        </Link>
      </div>

      {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{err}</div>}
      {msg && <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{msg}</div>}

      <form onSubmit={handleProvision} className="grid md:grid-cols-5 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-100">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Active Worker</label>
          <select
            value={selectedWorkerId}
            onChange={(e) => {
              setSelectedWorkerId(e.target.value);
              const w = workers.find((x) => x.id === e.target.value);
              if (w?.email) setEmail(w.email);
            }}
            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
            required
          >
            <option value="">Select worker...</option>
            {unprovisioned.map((w) => (
              <option key={w.id} value={w.id}>{w.code} — {w.fullName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Login Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
            placeholder="worker@domain.com"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Temp Password (min 8)</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
            placeholder="••••••••"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700 py-2">
          <input type="checkbox" checked={canViewOwnComp} onChange={(e) => setCanViewOwnComp(e.target.checked)} />
          <span>View own pay</span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="px-3 py-2 rounded-lg bg-[#124BFF] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Creating..." : "Create Worker Login"}
        </button>
      </form>

      {accounts.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Worker Code</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Permissions</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className="border-b border-slate-50">
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#124BFF]">{a.workerCode}</td>
                  <td className="py-2.5 pr-3">{a.email}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`px-2 py-0.5 rounded font-semibold text-[10px] ${a.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 flex flex-wrap gap-1.5">
                    {(["canViewProjects", "canViewOwnCompensation"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => togglePerm(a, k)}
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${a.permissions[k] ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-slate-50 border-slate-200 text-slate-400"}`}
                      >
                        <Shield size={10} className="inline mr-1" />
                        {k === "canViewProjects" ? "Assigned projects" : "Own compensation"}
                      </button>
                    ))}
                  </td>
                  <td className="py-2.5 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await sendWorkerPasswordReset(a.email);
                        setMsg(`Password recovery triggered for ${a.email}.`);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 text-[11px] hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <Mail size={11} /> Reset
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleWorkerAccountStatus(a.id, a.status === "ACTIVE" ? "INACTIVE" : "ACTIVE");
                        await load();
                      }}
                      className="px-2 py-1 rounded border border-slate-200 text-[11px] hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      {a.status === "ACTIVE" ? <UserX size={11} /> : <UserCheck size={11} />}
                      {a.status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {events.length > 0 && (
        <div className="pt-2 border-t border-slate-100">
          <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Recent Worker Login &amp; Failed-Attempt History</p>
          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-slate-600">
            {events.map((ev) => (
              <div key={String(ev.id)} className="flex justify-between">
                <span>{String(ev.email)} — <strong>{String(ev.event_type)}</strong></span>
                <span className="text-slate-400 font-mono">{String(ev.created_at).slice(0, 19).replace("T", " ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
