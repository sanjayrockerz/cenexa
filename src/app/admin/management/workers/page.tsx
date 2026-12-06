"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { WorkerEntity, formatPaise } from "@/types/admin";
import {
  getWorkers,
  createWorker,
  updateWorker,
  setWorkerStatus,
  getWorkerActiveResponsibilities,
  WorkerInput,
} from "@/lib/data/workers";
import { reassignCustomerResponsibility, reassignAgreementOwner } from "@/lib/data/agreements";
import { reassignProjectManager } from "@/lib/data/projects";
import { isMfaStepUpActive } from "@/lib/auth/mfa";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import { WorkerAccountsPanel } from "@/components/admin/workers/worker-accounts-panel";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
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
  const [projectCompensationRupees, setProjectCompensationRupees] = useState(0);
  const [compensationArrangement, setCompensationArrangement] = useState<"PRESERVE" | "SALARIED" | "PROJECT" | "HYBRID" | "INCENTIVE">("SALARIED");
  const [incentivePercent, setIncentivePercent] = useState(5);
  const [payoutMethod, setPayoutMethod] = useState<"BANK_TRANSFER" | "UPI" | "CHEQUE">("BANK_TRANSFER");
  const [formError, setFormError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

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
    setProjectCompensationRupees(0);
    setCompensationArrangement("SALARIED");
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
      setProjectCompensationRupees(w.compensation.projectRatePaise / 100);
      setIncentivePercent(w.compensation.incentivePercentage);
      setPayoutMethod(w.compensation.payoutMethod || "BANK_TRANSFER");
    }
    // The stored compensation table has amounts but no arrangement discriminator.
    // Preserve it on ordinary profile edits rather than guessing and writing zeros.
    setCompensationArrangement("PRESERVE");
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
      ...(compensationArrangement === "PRESERVE" ? {} : { compensation: {
        monthlySalaryRupees: compensationArrangement === "SALARIED" || compensationArrangement === "HYBRID" ? Number(salaryRupees) : 0,
        projectRateRupees: compensationArrangement === "PROJECT" || compensationArrangement === "HYBRID" ? Number(projectCompensationRupees) : 0,
        incentivePercentage: Number(incentivePercent),
        payoutMethod,
      } }),
    };

    startTransition(async () => {
      if (editingWorker) {
        const res = await updateWorker(editingWorker.id, input);
        if (!res.success) {
          setFormError(res.error || "Failed to update worker.");
        } else {
          if (Object.keys(customFields).length > 0) {
            await saveCustomFieldValues("WORKER", editingWorker.id, customFields);
          }
          setFormSuccess("Worker profile updated successfully!");
          await fetchWorkers();
          setTimeout(() => setModalOpen(false), 600);
        }
      } else {
        const res = await createWorker(input);
        if (!res.success) {
          setFormError(res.error || "Failed to register worker.");
        } else {
          if (res.worker?.id && Object.keys(customFields).length > 0) {
            await saveCustomFieldValues("WORKER", res.worker.id, customFields);
          }
          setFormSuccess(`Worker ${res.worker?.code} registered successfully!`);
          await fetchWorkers();
          setTimeout(() => setModalOpen(false), 600);
        }
      }
    });
  };

  const emailFormatError = emailTouched && email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? "Enter a valid email address."
    : "";
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneFormatError = phoneTouched && phone.length > 0 && (phoneDigits.length < 7 || phoneDigits.length > 15)
    ? "Enter a phone number with 7–15 digits."
    : "";

  const [deactWorker, setDeactWorker] = useState<WorkerEntity | null>(null);
  const [deactDeps, setDeactDeps] = useState<{
    customers: Array<{ id: string; code: string; companyName: string; role: string }>;
    projects: Array<{ id: string; code: string; name: string; status: string }>;
    agreements: Array<{ id: string; agreementCode: string; name: string; status: string }>;
  } | null>(null);
  const [replacementWorkerId, setReplacementWorkerId] = useState("");
  const [deactError, setDeactError] = useState<string | null>(null);
  const [deactBusy, setDeactBusy] = useState(false);

  const handleToggleStatus = async (w: WorkerEntity) => {
    const next = w.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (next === "INACTIVE") {
      const deps = await getWorkerActiveResponsibilities(w.id);
      if (deps.customers.length > 0 || deps.projects.length > 0 || deps.agreements.length > 0) {
        const otherActive = workers.find((x) => x.id !== w.id && x.status === "ACTIVE");
        setReplacementWorkerId(otherActive?.id || "");
        setDeactDeps(deps);
        setDeactWorker(w);
        setDeactError(null);
        return;
      }
    }
    const res = await setWorkerStatus(w.id, next);
    if (!res.success) {
      setFormError(res.error || "Failed to update worker status.");
    }
    fetchWorkers();
  };

  const handleResolveAndDeactivate = async () => {
    if (!deactWorker || !deactDeps || !replacementWorkerId || deactBusy) return;
    setDeactBusy(true);
    setDeactError(null);
    try {
      for (const c of deactDeps.customers) {
        for (const r of c.role.split(",").map((x) => x.trim())) {
          if (r === "ACQUISITION_OWNER" || r === "ACCOUNT_MANAGER" || r === "SALES_REPRESENTATIVE") {
            const res = await reassignCustomerResponsibility(
              c.id,
              r,
              replacementWorkerId,
              `Worker deactivation handover from ${deactWorker.fullName}`
            );
            if (!res.success) throw new Error(res.error || "Customer reassignment failed");
          }
        }
      }
      for (const p of deactDeps.projects) {
        const res = await reassignProjectManager(
          p.id,
          replacementWorkerId,
          `Worker deactivation handover from ${deactWorker.fullName}`
        );
        if (!res.success) throw new Error(res.error || "Project reassignment failed");
      }
      for (const a of deactDeps.agreements) {
        const res = await reassignAgreementOwner(
          a.id,
          replacementWorkerId,
          `Worker deactivation handover from ${deactWorker.fullName}`
        );
        if (!res.success) throw new Error(res.error || "Agreement reassignment failed");
      }
      const deactRes = await setWorkerStatus(deactWorker.id, "INACTIVE");
      if (!deactRes.success) throw new Error(deactRes.error || "Deactivation failed");
      setDeactWorker(null);
      setDeactDeps(null);
      await fetchWorkers();
    } catch (err) {
      setDeactError(err instanceof Error ? err.message : "Failed to reassign dependencies.");
    } finally {
      setDeactBusy(false);
    }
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
                  <td colSpan={8} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">No workers found matching the search criteria.</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setModalOpen(true)}
                        className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Add First Worker
                      </button>
                    </div>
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
                    onBlur={() => setEmailTouched(true)}
                    aria-invalid={Boolean(emailFormatError)}
                    aria-describedby={emailFormatError ? "worker-email-error" : undefined}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                  {emailFormatError && <p id="worker-email-error" className="mt-1 text-[10px] text-rose-700">{emailFormatError}</p>}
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
                    onBlur={() => setPhoneTouched(true)}
                    aria-invalid={Boolean(phoneFormatError)}
                    aria-describedby={phoneFormatError ? "worker-phone-error" : undefined}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                  {phoneFormatError && <p id="worker-phone-error" className="mt-1 text-[10px] text-rose-700">{phoneFormatError}</p>}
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

                <label className="block text-slate-600 text-[11px]">Compensation arrangement
                  <select value={compensationArrangement} onChange={(e) => setCompensationArrangement(e.target.value as typeof compensationArrangement)} className="mt-1 w-full h-9 rounded border border-slate-200 bg-white px-2 text-xs">
                    {editingWorker && <option value="PRESERVE">Keep existing compensation unchanged</option>}
                    <option value="SALARIED">Monthly salaried employee</option>
                    <option value="PROJECT">Project-based contractor</option>
                    <option value="HYBRID">Monthly salary + project compensation</option>
                    <option value="INCENTIVE">Incentive-based compensation</option>
                  </select>
                </label>
                {compensationArrangement === "PRESERVE" && <p className="text-xs text-slate-500">Existing confidential compensation is preserved when saving this profile. Select an arrangement only when changing compensation.</p>}
                <div className="grid grid-cols-2 gap-2">
                  {(compensationArrangement === "SALARIED" || compensationArrangement === "HYBRID") && <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Monthly Salary (₹)</label>
                    <NumericInput
                      min={0}
                      value={salaryRupees}
                      onValueChange={setSalaryRupees}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold tabular-nums"
                    />
                  </div>}
                  {(compensationArrangement === "PROJECT" || compensationArrangement === "HYBRID") && <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Default Project Compensation (₹)</label>
                    <NumericInput min={0} value={projectCompensationRupees} onValueChange={setProjectCompensationRupees} className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold tabular-nums" />
                  </div>}
                  <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Incentive %</label>
                    <NumericInput
                      min={0}
                      max={100}
                      value={incentivePercent}
                      onValueChange={setIncentivePercent}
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

              <DynamicCustomFields
                targetModule="WORKER"
                entityId={editingWorker?.id}
                values={customFields}
                onChange={setCustomFields}
              />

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

      {/* Worker Deactivation Dependency Resolution Modal (G2.3) */}
      {deactWorker && deactDeps && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">
                Reassign Responsibilities Before Deactivating {deactWorker.fullName}
              </h3>
              <button type="button" onClick={() => setDeactWorker(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-600 max-h-48 overflow-y-auto">
              {deactDeps.customers.length > 0 && (
                <div>
                  <p className="font-bold text-slate-800">Customer Responsibilities ({deactDeps.customers.length})</p>
                  {deactDeps.customers.map((c) => (
                    <p key={c.id}>• {c.code} {c.companyName} ({c.role})</p>
                  ))}
                </div>
              )}
              {deactDeps.projects.length > 0 && (
                <div>
                  <p className="font-bold text-slate-800">Active Project Management ({deactDeps.projects.length})</p>
                  {deactDeps.projects.map((p) => (
                    <p key={p.id}>• {p.code} {p.name} ({p.status})</p>
                  ))}
                </div>
              )}
              {deactDeps.agreements.length > 0 && (
                <div>
                  <p className="font-bold text-slate-800">Active Commercial Agreements ({deactDeps.agreements.length})</p>
                  {deactDeps.agreements.map((a) => (
                    <p key={a.id}>• {a.agreementCode} {a.name} ({a.status})</p>
                  ))}
                </div>
              )}
            </div>
            {deactError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {deactError}
              </div>
            )}
            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-slate-700">Select Active Replacement Worker *</label>
              <select
                value={replacementWorkerId}
                onChange={(e) => setReplacementWorkerId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Select replacement worker</option>
                {workers
                  .filter((x) => x.id !== deactWorker.id && x.status === "ACTIVE")
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.fullName} ({x.designation})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeactWorker(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!replacementWorkerId || deactBusy}
                onClick={handleResolveAndDeactivate}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold disabled:opacity-50"
              >
                {deactBusy ? "Reassigning & Deactivating..." : "Reassign All & Deactivate"}
              </button>
            </div>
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

      <WorkerAccountsPanel workers={workers} />
    </AdminModulePage>
  );
}
