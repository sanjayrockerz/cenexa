import { redirect } from "next/navigation";
import { Briefcase, Wallet, LogOut } from "lucide-react";
import { getWorkerSession, getWorkerWorkspaceData, signOutWorker } from "@/lib/auth/worker-auth";
import { formatPaise } from "@/types/admin";
import { AdminStatusBadge } from "@/components/admin/admin-status-badge";

export const dynamic = "force-dynamic";

export default async function WorkerPortalPage() {
  const session = await getWorkerSession();
  if (!session) {
    redirect("/worker/login");
  }

  const { projects, ownCompensation } = await getWorkerWorkspaceData();
  const { permissions, workerCode } = session.account;

  async function handleLogout() {
    "use server";
    await signOutWorker();
    redirect("/worker/login");
  }

  return (
    <div className="admin-root min-h-screen">
      <header className="admin-dashboard-header">
        <div>
          <span className="text-xs font-semibold text-[#0038d9]">
            {workerCode} · Restricted Worker Portal
          </span>
          <h1 className="text-2xl font-bold tracking-tight">{session.workerName}</h1>
        </div>
        <form action={handleLogout}>
          <button
            type="submit"
            className="admin-action border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </form>
      </header>

      <main className="admin-canvas admin-canvas--module admin-module-page">
        {/* Assigned Projects */}
        {permissions.canViewProjects && (
          <section className="admin-dashboard-panel">
            <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
              <Briefcase size={16} className="text-[#124BFF]" />
              <span>Assigned Projects ({projects.length})</span>
            </h2>
            {projects.length === 0 ? (
              <p className="text-sm text-slate-600">No active projects assigned to you.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {projects.map((p) => (
                  <div key={String(p.id)} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                      <span className="font-mono font-bold text-[#124BFF]">{String(p.code)}</span>
                      <AdminStatusBadge status={String(p.status)}>{String(p.status)}</AdminStatusBadge>
                    </div>
                    <p className="text-sm font-semibold">{String(p.name)}</p>
                    <p className="text-sm text-slate-600 mt-1">
                      Division: {String(p.business_division)} · Target: {String(p.expected_completion_date || "—")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Own Compensation (only if explicitly enabled by Admin) */}
        {permissions.canViewOwnCompensation && (
          <section className="admin-dashboard-panel">
            <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
              <Wallet size={16} className="text-amber-600" />
              <span>My Compensation Summary</span>
            </h2>
            {!ownCompensation ? (
              <p className="text-sm text-slate-600">No compensation profile configured yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-400 block">Monthly Salary</span>
                  <strong className="text-sm">{formatPaise(Number(ownCompensation.monthly_salary_paise || 0))}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-400 block">Project Pay</span>
                  <strong className="text-sm">{formatPaise(Number(ownCompensation.project_compensation_paise || 0))}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-400 block">Fixed Incentive</span>
                  <strong className="text-sm">{formatPaise(Number(ownCompensation.fixed_incentive_paise || 0))}</strong>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-400 block">Payout Method</span>
                  <strong className="text-sm">{String(ownCompensation.payout_method || "—")}</strong>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
