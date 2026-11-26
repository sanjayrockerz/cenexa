"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { WorkerEntity, formatPaise } from "@/types/admin";
import {
  getWorkers,
  createWorker,
  updateWorker,
  setWorkerStatus,
  WorkerInput,
} from "@/lib/data/workers";
import { isMfaStepUpActive } from "@/lib/auth/mfa";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import {
  UserCheck,
  Search,
  Plus,
  ShieldCheck,
  Lock,
  Unlock,
  Edit2,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  Briefcase,
} from "lucide-react";

export default function WorkersPage() {
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [query, setQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL">("ACTIVE");

  // MFA Step-Up Confidential Compensation State
  const [compensationUnlocked, setCompensationUnlocked] = useState(false);
  const [mfaDialogOpen, setMfaDialogOpen] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<WorkerEntity | null>(null);
  const [isPending, startTransition] = useTransition();

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split("T")[0]);
  const [designation, setDesignation] = useState("");
  const [businessDivisions, setBusinessDivisions] = useState<("WEB_DEV" | "DIGITAL_MKT")[]>(["WEB_DEV"]);
  const [engagementType, setEngagementType] = useState<"FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN">("FULL_TIME");
  const [salaryRupees, setSalaryRupees] = useState(50000);
  const [incentivePercent, setIncentivePercent] = useState(5);
  const [payoutMethod, setPayoutMethod] = useState<"BANK_TRANSFER" | "UPI" | "CHEQUE">("BANK_TRANSFER");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const fetchWorkers = async () => {
    const unlocked = await isMfaStepUpActive();
    setCompensationUnlocked(unlocked);
    const list = await getWorkers({
      query,
      division: divisionFilter,
      status: statusFilter,
      includeCompensation: unlocked,
    });
    setWorkers(list);
  };

  useEffect(() => {
    fetchWorkers();
  }, [query, divisionFilter, statusFilter, compensationUnlocked]);

  const openCreateModal = () => {
    setEditingWorker(null);
    setFullName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setJoiningDate(new Date().toISOString().split("T")[0]);
    setDesignation(divisionFilter === "DIGITAL_MKT" ? "Growth Specialist" : "Full Stack Engineer");
    setBusinessDivisions(divisionFilter === "DIGITAL_MKT" ? ["DIGITAL_MKT"] : ["WEB_DEV"]);
    setEngagementType("FULL_TIME");
    setSalaryRupees(55000);
    setIncentivePercent(5);
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (w: WorkerEntity) => {
    setEditingWorker(w);
    setFullName(w.fullName);
    setPhone(w.phone);
    setEmail(w.email);
    setAddress(w.address || "");
    setJoiningDate(w.joiningDate);
    setDesignation(w.designation);
    setBusinessDivisions(w.businessDivisions);
    setEngagementType(w.engagementType);
    if (w.compensation) {
      setSalaryRupees(w.compensation.monthlySalaryPaise / 100);
      setIncentivePercent(w.compensation.incentivePercentage);
      setPayoutMethod(w.compensation.payoutMethod || "BANK_TRANSFER");
    }
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const input: WorkerInput = {
      fullName,
      phone,
      email,
      address: address.trim() || undefined,
      joiningDate,
      designation,
      businessDivisions,
      engagementType,
      status: editingWorker ? editingWorker.status : "ACTIVE",
      compensation: {
        monthlySalaryRupees: Number(salaryRupees),
        projectRateRupees: 0,
        incentivePercentage: Number(incentivePercent),
        payoutMethod,
      },
    };

    startTransition(async () => {
      if (editingWorker) {
        const res = await updateWorker(editingWorker.id, input);
        if (!res.success) {
          setFormError(res.error || "Failed to update worker.");
        } else {
          setFormSuccess("Worker profile updated successfully!");
          await fetchWorkers();
          setTimeout(() => setModalOpen(false), 600);
        }
      } else {
        const res = await createWorker(input);
        if (!res.success) {
          setFormError(res.error || "Failed to register worker.");
        } else {
          setFormSuccess(`Worker ${res.worker?.code} registered successfully!`);
          await fetchWorkers();
          setTimeout(() => setModalOpen(false), 600);
        }
      }
    });
  };

  const handleToggleStatus = async (w: WorkerEntity) => {
    const next = w.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    await setWorkerStatus(w.id, next);
    fetchWorkers();
  };

  const toggleDivision = (div: "WEB_DEV" | "DIGITAL_MKT") => {
    if (businessDivisions.includes(div)) {
      if (businessDivisions.length > 1) {
        setBusinessDivisions(businessDivisions.filter((d) => d !== div));
      }
    } else {
      setBusinessDivisions([...businessDivisions, div]);
    }
  };

  const stats = useMemo(() => {
    const total = workers.length;
    const active = workers.filter((w) => w.status === "ACTIVE").length;
    const fullTime = workers.filter((w) => w.engagementType === "FULL_TIME").length;
    return [
      { label: "Active Workers", value: String(active), change: `${fullTime} Full-time` },
      { label: "Total Roster", value: String(total) },
      { label: "Compensation Access", value: compensationUnlocked ? "UNLOCKED (15m)" : "LOCKED (MFA Required)" },
      { label: "Disbursement Gate", value: "Phase 4" },
    ];
  }, [workers, compensationUnlocked]);

  return (
    <AdminModulePage
      title="Team Directory & Payroll Configuration"
      description="Internal engineering and marketing roster, role assignments, and confidential salary structures."
      badge="MANAGEMENT / WORKERS"
      primaryActionLabel="Add Team Member"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        {/* Step-Up Compensation Notice */}
        <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
          compensationUnlocked
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
            : "bg-blue-50/70 border-blue-200 text-blue-900"
        }`}>
          <div className="flex items-center gap-2.5">
            {compensationUnlocked ? (
              <Unlock size={18} className="text-emerald-600 flex-shrink-0" />
            ) : (
              <Lock size={18} className="text-[#124BFF] flex-shrink-0" />
            )}
            <div>
              <p className="font-bold">
                {compensationUnlocked
                  ? "Confidential Compensation Access: ACTIVE"
                  : "Confidential Compensation Access: LOCKED"}
              </p>
              <p className="text-[11px] opacity-80">
                {compensationUnlocked
                  ? "15-minute sliding security window is active. Monthly salaries, incentives and payout accounts are viewable."
                  : "Worker salary and bank/UPI payout details require secondary 6-digit TOTP verification."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMfaDialogOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[#124BFF] text-white font-bold hover:bg-blue-700 transition-colors flex-shrink-0"
          >
            {compensationUnlocked ? "Re-verify Step-Up" : "Unlock Compensation"}
          </button>
        </div>

        {/* Toolbar: Search, Division Filter, Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search team member, code or role..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full h-8 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
              />
            </div>

            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setDivisionFilter("COMBINED")}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  divisionFilter === "COMBINED" ? "bg-white text-[#124BFF] shadow-2xs font-bold" : "text-slate-600"
                }`}
              >
                All Team
              </button>
              <button
                type="button"
                onClick={() => setDivisionFilter("WEB_DEV")}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  divisionFilter === "WEB_DEV" ? "bg-white text-[#124BFF] shadow-2xs font-bold" : "text-slate-600"
                }`}
              >
                Web Dev
              </button>
              <button
                type="button"
                onClick={() => setDivisionFilter("DIGITAL_MKT")}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  divisionFilter === "DIGITAL_MKT" ? "bg-white text-[#124BFF] shadow-2xs font-bold" : "text-slate-600"
                }`}
              >
                Digital Mkt
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL")}
              className="h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ACTIVE">Active Team</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ALL">All Statuses</option>
            </select>
          </div>
        </div>

        {/* Workers Table */}
        <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                <th className="py-2.5 px-3">Worker Code</th>
                <th className="py-2.5 px-3">Team Member</th>
                <th className="py-2.5 px-3">Designation &amp; Type</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3 text-right">Monthly Compensation</th>
                <th className="py-2.5 px-3">Payout Method</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No workers found matching the search criteria.
                  </td>
                </tr>
              ) : (
                workers.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{w.code}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{w.fullName}</div>
                      <span className="text-[11px] text-slate-500">{w.email} • {w.phone}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <div>{w.designation}</div>
                      <span className="text-[10px] text-slate-400 capitalize">
                        {w.engagementType.replace("_", " ").toLowerCase()} • Joined {w.joiningDate}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1">
                        {w.businessDivisions.map((d) => (
                          <span
                            key={d}
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                              d === "WEB_DEV"
                                ? "bg-blue-50 text-blue-700 border border-blue-100"
                                : "bg-purple-50 text-purple-700 border border-purple-100"
                            }`}
                          >
                            {d === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {compensationUnlocked && w.compensation ? (
                        <div>
                          <span className="font-bold text-[#0B1F40] tabular-nums">
                            {formatPaise(w.compensation.monthlySalaryPaise)}/mo
                          </span>
                          {w.compensation.incentivePercentage > 0 && (
                            <span className="text-[10px] text-emerald-600 block font-semibold">
                              +{w.compensation.incentivePercentage}% incentive
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1 text-slate-400">
                          <Lock size={12} />
                          <span className="italic text-[11px]">Confidential</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {compensationUnlocked && w.compensation ? (
                        <span className="font-medium text-slate-700">
                          {w.compensation.payoutMethod?.replace("_", " ") || "Not Configured"}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(w)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer ${
                          w.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}
                      >
                        {w.status}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(w)}
                        className="p-1 rounded text-slate-500 hover:text-[#124BFF] hover:bg-blue-50 transition-colors"
                        title="Edit Worker Profile"
                      >
                        <Edit2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Worker Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck size={18} className="text-[#124BFF]" />
                <h3 className="font-bold text-sm text-[#0B1F40]">
                  {editingWorker ? `Edit Team Member (${editingWorker.code})` : "Register Team Member"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle2 size={15} className="flex-shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Legal Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kiran S."
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="kiran@cenexa.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98440 11223"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Joining Date *</label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role / Designation *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lead Full Stack Dev"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Engagement Type</label>
                  <select
                    value={engagementType}
                    onChange={(e) => setEngagementType(e.target.value as "FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN")}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    <option value="FULL_TIME">Full-time Employee</option>
                    <option value="CONTRACT">Project Contractor</option>
                    <option value="PART_TIME">Part-time Specialist</option>
                    <option value="INTERN">Intern</option>
                  </select>
                </div>
              </div>

              {/* Confidential Compensation Inputs */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                  <Lock size={12} className="text-[#124BFF]" />
                  <span>Confidential Compensation Configuration</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Monthly Salary (₹)</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={salaryRupees}
                      onChange={(e) => setSalaryRupees(Number(e.target.value))}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Incentive %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={incentivePercent}
                      onChange={(e) => setIncentivePercent(Number(e.target.value))}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Payout Method</label>
                    <select
                      value={payoutMethod}
                      onChange={(e) => setPayoutMethod(e.target.value as "BANK_TRANSFER" | "UPI" | "CHEQUE")}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="UPI">UPI</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold disabled:opacity-50"
                >
                  {isPending ? "Saving..." : editingWorker ? "Save Changes" : "Register Worker"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MFA Step-Up Dialog */}
      <MfaStepUpDialog
        isOpen={mfaDialogOpen}
        onClose={() => setMfaDialogOpen(false)}
        onSuccess={() => {
          setCompensationUnlocked(true);
          fetchWorkers();
        }}
        title="Unlock Confidential Compensation Data"
        description="Viewing internal worker salaries, incentive percentages and payout accounts requires secondary 2-factor authentication."
      />
    </AdminModulePage>
  );
}
