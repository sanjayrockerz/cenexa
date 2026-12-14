import { redirect } from "next/navigation";
import { Briefcase, Wallet, LogOut } from "lucide-react";
import { getWorkerSession, getWorkerWorkspaceData, signOutWorker } from "@/lib/auth/worker-auth";
import { formatPaise } from "@/types/admin";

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
    <div className="min-h-screen bg-[#FAF9F6] text-[#17212b]">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#29c7a0] font-bold">
            {workerCode} · Restricted Worker Portal
          </span>
          <h1 className="text-lg font-bold">{session.workerName}</h1>
        </div>
        <form action={handleLogout}>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </form>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Assigned Projects */}
        {permissions.canViewProjects && (
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
              <Briefcase size={16} className="text-[#124BFF]" />
              <span>Assigned Projects ({projects.length})</span>
            </h2>
            {projects.length === 0 ? (
              <p className="text-xs text-slate-400">No active projects assigned to you.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {projects.map((p) => (
                  <div key={String(p.id)} className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono font-bold text-[#124BFF]">{String(p.code)}</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold">
                        {String(p.status)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold">{String(p.name)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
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
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
              <Wallet size={16} className="text-amber-600" />
              <span>My Compensation Summary</span>
            </h2>
            {!ownCompensation ? (
              <p className="text-xs text-slate-400">No compensation profile configured yet.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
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
