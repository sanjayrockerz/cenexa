"use client";

import { useState, useEffect, useMemo, useTransition, useRef, useCallback } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { WorkerEntity, formatPaise } from "@/types/admin";
import {
  getWorkers,
  getWorkerDirectoryMetrics,
  createWorker,
  updateWorker,
  setWorkerStatus,
  getWorkerActiveResponsibilities,
  WorkerInput,
} from "@/lib/data/workers";
import { reassignCustomerResponsibility, reassignAgreementOwner } from "@/lib/data/agreements";
import { reassignProjectManager } from "@/lib/data/projects";
import { WorkerAccountsPanel } from "@/components/admin/workers/worker-accounts-panel";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { orderPaymentMethods } from "@/lib/admin-controls/payment-methods";
import { paymentMethodLabel, displayLabel } from "@/lib/admin-controls/display-labels";
import {
  UserCheck,
  Lock,
  Edit2,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  Briefcase,
} from "lucide-react";

async function withTimeout<T>(promise: Promise<T>, timeoutMs = 20000): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("Worker records are taking longer than expected. Refresh to retry.")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

export default function WorkersPage() {
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [workerMetrics, setWorkerMetrics] = useState({ total: 0, active: 0, fullTime: 0, contractors: 0 });
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [listError, setListError] = useState<string | null>(null);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const requestId = useRef(0);
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL">("ACTIVE");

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
  const [payoutMethod, setPayoutMethod] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [formError, setFormError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const fetchWorkers = useCallback(async () => {
    const request = ++requestId.current;
    setLoadingWorkers(true);
    if (dateRange.error) { setListError(dateRange.error); setLoadingWorkers(false); return; }
    try {
      const [list, metrics] = await withTimeout(Promise.all([getWorkers({
        query: debouncedQuery,
        division: divisionFilter,
        status: statusFilter,
        includeCompensation: true,
        dateFrom: dateRange.range.from,
        dateTo: dateRange.range.to,
      }), getWorkerDirectoryMetrics()]));
      if (request !== requestId.current) return;
      setWorkers(list);
      setWorkerMetrics(metrics);
      setListError(null);
    } catch (error) {
      if (request === requestId.current) setListError(error instanceof Error ? error.message : "Unable to load workers.");
    } finally {
      if (request === requestId.current) setLoadingWorkers(false);
    }
  }, [dateRange, debouncedQuery, divisionFilter, statusFilter]);

  useAdminRefresh(fetchWorkers);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    void fetchWorkers();
    return () => { requestId.current += 1; };
  }, [fetchWorkers]);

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
      setPayoutMethod(w.compensation.payoutMethod === "CASH" ? "CASH" : "BANK_TRANSFER");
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

  const stats = useMemo(() => {
    const { total, active, fullTime, contractors } = workerMetrics;
    return [
      { label: "Total Workers", value: loadingWorkers ? "—" : String(total), tone: "blue" as const, icon: <UserCheck size={18} /> },
      { label: "Active Workers", value: loadingWorkers ? "—" : String(active), description: "Currently active", tone: "green" as const, icon: <CheckCircle2 size={18} /> },
      { label: "Full-time Employees", value: loadingWorkers ? "—" : String(fullTime), tone: "purple" as const, icon: <Briefcase size={18} /> },
      { label: "Contractors", value: loadingWorkers ? "—" : String(contractors), tone: "orange" as const, icon: <CreditCard size={18} /> },
    ];
  }, [workerMetrics, loadingWorkers]);

  return (
    <AdminModulePage
      title="Workers & Payroll"
      description="Manage your team, compensation and payouts."
      badge="MANAGEMENT / WORKERS"
      primaryActionLabel="Add Worker"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        {listError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{listError}</p>}
        <p className="text-xs text-slate-500">Date filter uses the worker&apos;s joining date.</p>
        <AdminFilterToolbar
          datePreset={datePreset}
          onDatePresetChange={setDatePreset}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={setDateFrom}
          onDateToChange={setDateTo}
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="Search worker, code, phone or role…"
          division={divisionFilter}
          onDivisionChange={setDivisionFilter}
          status={statusFilter}
          statuses={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "ARCHIVED", label: "Archived" }, { value: "ALL", label: "All statuses" }]}
          onStatusChange={(value) => setStatusFilter(value as "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL")}
          onClear={() => { setQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivisionFilter("COMBINED"); setStatusFilter("ACTIVE"); }}
          onExport={(format) => { void (async () => {
            if (dateRange.error) { setListError(dateRange.error); return; }
            try {
              const matches = await getWorkers({ query, division: divisionFilter, status: statusFilter, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
              await downloadReport("cenexa-workers.csv", [["Worker code", "Name", "Phone", "Email", "Role", "Divisions", "Status", "Joining date"], ...matches.map((worker) => [worker.code, worker.fullName, worker.phone, worker.email, worker.designation, worker.businessDivisions.join("; "), worker.status, worker.joiningDate])], format);
            } catch (error) { setListError(error instanceof Error ? error.message : "Unable to export workers."); }
          })(); }}
        />

        {/* Workers Table */}
        <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                <th className="py-2.5 px-3">Worker Code</th>
                <th className="py-2.5 px-3">Team Member</th>
                <th className="py-2.5 px-3">Designation &amp; Type</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3 text-right">Compensation</th>
                <th className="py-2.5 px-3">Payout Method</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingWorkers ? (
                <tr><td colSpan={8} className="py-10 text-center text-slate-500" role="status">Loading workers…</td></tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center space-y-3">
                    <p className="font-semibold text-slate-700">{query || datePreset !== "ALL" || divisionFilter !== "COMBINED" || statusFilter !== "ACTIVE" ? "No workers match the selected filters." : "No team members yet."}</p>
                    <p className="text-xs text-slate-500">{query || datePreset !== "ALL" || divisionFilter !== "COMBINED" || statusFilter !== "ACTIVE" ? "Clear filters or change your search." : "Add your first employee or contractor."}</p>
                    {!query && datePreset === "ALL" && divisionFilter === "COMBINED" && statusFilter === "ACTIVE" && <button type="button" onClick={openCreateModal} className="rounded-lg bg-[#124BFF] px-4 py-2 text-xs font-bold text-white hover:bg-blue-600">+ Add Worker</button>}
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
                      {w.compensation ? (
                        <div>
                          <span className="font-bold text-[#0B1F40] tabular-nums">
                            {w.engagementType === "CONTRACT" || w.compensation.monthlySalaryPaise === 0
                              ? w.compensation.projectRatePaise > 0 ? `${formatPaise(w.compensation.projectRatePaise)} / project` : "Project-based"
                              : `${formatPaise(w.compensation.monthlySalaryPaise)} / month`}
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
                      {w.compensation ? (
                        <span className="font-medium text-slate-700">
                          {w.compensation.payoutMethod ? paymentMethodLabel(w.compensation.payoutMethod) : "Not Configured"}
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
                        {displayLabel(w.status)}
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
        <AdminDialog open onClose={() => { if (!isPending) setModalOpen(false); }} size="large" label="Team member">
            <div className="admin-dialog__header">
              <div className="flex items-center gap-2">
                <UserCheck size={18} className="text-[#124BFF]" />
                <h3 className="font-bold text-sm text-[#0B1F40]">
                  {editingWorker ? `Edit Team Member (${editingWorker.code})` : "Register Team Member"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={isPending}
                aria-label="Close form"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3.5 text-xs">
            {formError && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle2 size={15} className="flex-shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}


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
                  <span>Compensation</span>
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
                      fieldSize="compact"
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
                      onChange={(e) => setPayoutMethod(e.target.value as "BANK_TRANSFER" | "CASH")}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    >
                      {orderPaymentMethods([{ value: "BANK_TRANSFER", label: "Bank Transfer / UPI" }, { value: "CASH", label: "Cash" }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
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

              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isPending}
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
        </AdminDialog>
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

      <WorkerAccountsPanel workers={workers} />
    </AdminModulePage>
  );
}
