"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { MfaStepUpDialog } from "@/components/admin/mfa-stepup-dialog";
import type { MfaGuardFailure } from "@/lib/auth/mfa-result";
import { NumericInput } from "@/components/ui/numeric-input";
import { formatPaise, rupeesToPaise, ProjectEntity } from "@/types/admin";
import {
  getWorkerCompensationHistory,
  upsertWorkerCompensationConfig,
  getPayrollLedgerPage,
  getPayrollLedgerForExport,
  getWorkerPayrollSummaries,
  recordPayrollEntry,
  type WorkerCompConfigEntity,
  type WorkerPayrollEntryEntity,
  type WorkerPayrollSummary,
  type PayrollEntryType,
} from "@/lib/data/payroll";
import { getProjects } from "@/lib/data/projects";
import { AlertCircle, CheckCircle2, Lock, Plus, ShieldCheck, X } from "lucide-react";
import { orderPaymentMethods } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { displayLabel, divisionLabel } from "@/lib/admin-controls/display-labels";

export default function PayrollPage() {
  const [summaries, setSummaries] = useState<WorkerPayrollSummary[]>([]);
  const [ledger, setLedger] = useState<WorkerPayrollEntryEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PayrollEntryType>("ALL");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [linkedProjectId, setLinkedProjectId] = useState("");
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const listRequest = useRef(0);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const summaryRequest = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const handledPayoutLink = useRef(false);
  const payrollRequestKey = useRef<string | null>(null);
  const pendingPayroll = useRef<Parameters<typeof recordPayrollEntry>[0] | null>(null);
  const requireWorkerSelection = useRef(false);
  const [payrollRequestStarted, setPayrollRequestStarted] = useState(false);

  // Entry Modal
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [entryType, setEntryType] = useState<PayrollEntryType>("SALARY_ACCRUAL");
  const [entryDivision, setEntryDivision] = useState<"WEB_DEV" | "DIGITAL_MKT" | "SHARED">("WEB_DEV");
  const [projectId, setProjectId] = useState("");
  const [amountRupees, setAmountRupees] = useState(20000);
  const [paymentMethod, setPaymentMethod] = useState<"BANK_TRANSFER" | "CASH" | "INTERNAL_RECOVERY">("BANK_TRANSFER");
  const [referenceNote, setReferenceNote] = useState("");
  const [notes, setNotes] = useState("");

  // Compensation Config Modal (MFA Protected)
  const [compWorker, setCompWorker] = useState<WorkerPayrollSummary | null>(null);
  const [compHistory, setCompHistory] = useState<WorkerCompConfigEntity[]>([]);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showMfaDialog, setShowMfaDialog] = useState(false);
  const [salaryRupees, setSalaryRupees] = useState(20000);
  const [projCompRupees, setProjCompRupees] = useState(5000);
  const [fixedIncRupees, setFixedIncRupees] = useState(2000);
  const [pctIncentive, setPctIncentive] = useState(0);
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split("T")[0]);
  const [payoutMethod, setPayoutMethod] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [bankHolder, setBankHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [approvedTerms, setApprovedTerms] = useState("");

  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const fetchLedger = async () => {
    const request = ++listRequest.current;
    if (dateRange.error) { setListError(dateRange.error); setListLoading(false); return; }
    if (query !== debouncedQuery) { setListLoading(true); return; }
    setListLoading(true);
    try {
      const result = await getPayrollLedgerPage({ division, projectId: linkedProjectId || undefined, entryType: typeFilter, query: debouncedQuery, dateFrom: dateRange.range.from, dateTo: dateRange.range.to, page, limit: 20 });
      if (request !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setLedger(result.entries); setTotal(result.total); setTotalPages(result.totalPages); setListError("");
    } catch (err) { if (request === listRequest.current) setListError(err instanceof Error ? err.message : "Unable to load payroll entries."); }
    finally { if (request === listRequest.current) setListLoading(false); }
  };
  const loadSummaries = async () => {
    const request = ++summaryRequest.current;
    setSummaryLoading(true);
    setError(null);
    try {
      const [sums, prjs] = await Promise.all([
        getWorkerPayrollSummaries(division),
        getProjects({ division: "ALL" }),
      ]);
      if (request !== summaryRequest.current) return;
      setSummaries(sums);
      setProjects(prjs);
      if (!handledPayoutLink.current && !pendingPayroll.current && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const requestedWorkerId = params.get("workerId");
        if (params.get("action") === "payout" && requestedWorkerId) {
          const summary = sums.find((item) => item.workerId === requestedWorkerId && item.outstandingLiabilityPaise > 0);
          if (summary) {
            setWorkerId(summary.workerId);
            setEntryType("PAYOUT");
            setAmountRupees(summary.outstandingLiabilityPaise / 100);
            setReferenceNote(`Payable balance for ${summary.workerCode}`);
            setIsEntryOpen(true);
          }
          handledPayoutLink.current = true;
        }
      }
      if (sums.length > 0 && !workerId && !requireWorkerSelection.current) {
        setWorkerId(sums[0].workerId);
      }
    } catch (err) {
      if (request === summaryRequest.current) { setSummaries([]); setError(err instanceof Error ? err.message : "Failed to load payroll data."); }
    } finally { if (request === summaryRequest.current) setSummaryLoading(false); }
  };
  const loadData = async () => { await Promise.all([loadSummaries(), fetchLedger()]); };

  useAdminRefresh(loadData);

  const handleMfaFailure = (failure: MfaGuardFailure) => {
    if (failure.code === "MFA_ENROLLMENT_REQUIRED") {
      setError("TOTP MFA enrolment is required before viewing or editing confidential compensation records. Please enrol at Security & MFA (/admin/system/security).");
      return;
    }
    setMfaRequired(true);
    setShowMfaDialog(true);
  };

  useEffect(() => {
    void loadSummaries();
  }, [division]);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedQuery(query), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => { void fetchLedger(); return () => { listRequest.current += 1; }; }, [division, linkedProjectId, typeFilter, query, debouncedQuery, dateRange, page]);
  useEffect(() => {
    const projectId = new URLSearchParams(window.location.search).get("projectId");
    if (projectId) { setLinkedProjectId(projectId); setPage(1); }
  }, []);

  const openCompModal = async (w: WorkerPayrollSummary) => {
    setCompWorker(w);
    setMfaRequired(false);
    setError(null);
    try {
      const result = await getWorkerCompensationHistory(w.workerId);
      if (!result.ok) {
        handleMfaFailure(result);
        return;
      }
      const hist = result.data;
      setCompHistory(hist);
      if (hist[0]) {
        setSalaryRupees(hist[0].monthlySalaryPaise / 100);
        setProjCompRupees(hist[0].projectCompensationPaise / 100);
        setFixedIncRupees(hist[0].fixedIncentivePaise / 100);
        setPctIncentive(hist[0].percentageIncentive);
        setPayoutMethod(hist[0].payoutMethod);
        setBankHolder(hist[0].bankAccountHolder || "");
        setBankName(hist[0].bankName || "");
        setAccountNumber(hist[0].accountNumber || "");
        setIfscCode(hist[0].ifscCode || "");
        setUpiId(hist[0].upiId || "");
        setApprovedTerms(hist[0].approvedTerms || "");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load compensation config.";
      setError(msg);
    }
  };

  const handleSaveCompConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compWorker || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await upsertWorkerCompensationConfig({
        workerId: compWorker.workerId,
        effectiveFrom,
        monthlySalaryPaise: rupeesToPaise(salaryRupees),
        projectCompensationPaise: rupeesToPaise(projCompRupees),
        fixedIncentivePaise: rupeesToPaise(fixedIncRupees),
        percentageIncentive: pctIncentive,
        approvedTerms,
        payoutMethod,
        bankAccountHolder: bankHolder,
        bankName,
        accountNumber,
        ifscCode,
        upiId,
      });
      if (!result.ok) {
        handleMfaFailure(result);
        return;
      }
      await openCompModal(compWorker);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save compensation configuration.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerId || amountRupees <= 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = pendingPayroll.current || {
        workerId,
        projectId: projectId || undefined,
        businessDivision: entryDivision,
        entryType,
        amountPaise: rupeesToPaise(amountRupees),
        paymentMethod,
        referenceNote,
        notes,
        entryDate: new Date().toISOString().split("T")[0],
        idempotencyKey: payrollRequestKey.current || (payrollRequestKey.current = crypto.randomUUID()),
      };
      pendingPayroll.current = payload;
      setPayrollRequestStarted(true);
      const result = await recordPayrollEntry(payload);
      if (!result.ok) {
        setPayrollRequestStarted(false);
        handleMfaFailure(result);
        return;
      }
      payrollRequestKey.current = null;
      pendingPayroll.current = null;
      setPayrollRequestStarted(false);
      setIsEntryOpen(false);
      setReferenceNote("");
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payroll entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const startSeparatePayrollEntry = () => {
    if (submitting || !window.confirm("Check the payroll ledger, payout records and audit history first. The previous request may already have been recorded. Starting a separate entry creates a new request and could duplicate it. Continue?")) return;
    payrollRequestKey.current = null;
    pendingPayroll.current = null;
    setPayrollRequestStarted(false);
    requireWorkerSelection.current = true;
    setWorkerId("");
    setEntryType("SALARY_ACCRUAL");
    setEntryDivision("WEB_DEV");
    setProjectId("");
    setAmountRupees(0);
    setPaymentMethod("BANK_TRANSFER");
    setReferenceNote("");
    setNotes("");
    setError(null);
  };

  const totalEarned = summaries.reduce((s, w) => s + w.earnedCompensationPaise, 0);
  const totalPaid = summaries.reduce((s, w) => s + w.actualPayoutPaise, 0);
  const totalLiability = summaries.reduce((s, w) => s + w.outstandingLiabilityPaise, 0);
  const totalAdvances = summaries.reduce((s, w) => s + w.outstandingAdvancePaise, 0);
  const searchPending = query !== debouncedQuery;
  const displayedLedger = listLoading || listError || searchPending ? [] : ledger;
  const exportLedger = (format: ReportFormat) => { void (async () => {
    if (dateRange.error) { setListError(dateRange.error); return; }
    try {
      const rows = await getPayrollLedgerForExport({ division, projectId: linkedProjectId || undefined, entryType: typeFilter, query, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
      await downloadReport("cenexa-payroll-ledger.csv", [["Entry", "Date", "Worker", "Type", "Project", "Division", "Amount (INR)", "Reference"], ...rows.map((entry) => [entry.entryCode, entry.entryDate, entry.workerName, displayLabel(entry.entryType), entry.projectName || "", divisionLabel(entry.businessDivision), (entry.amountPaise / 100), entry.referenceNote || ""])], format);
    } catch (err) { setListError(err instanceof Error ? err.message : "Unable to export payroll entries."); }
  })(); };

  return (
    <AdminModulePage
      title="Worker payroll &amp; compensation ledger"
      description="Effective-dated compensation terms, salary/project accruals, advances, recoveries, and verified payouts."
      badge="FINANCE / PAYROLL"
      primaryActionLabel="Record Payroll Entry"
      onPrimaryAction={() => setIsEntryOpen(true)}
      stats={[
        { label: "Total Earned", value: summaryLoading || error ? "—" : formatPaise(totalEarned) },
        { label: "Total Paid Out", value: summaryLoading || error ? "—" : formatPaise(totalPaid) },
        { label: "Outstanding Liability", value: summaryLoading || error ? "—" : formatPaise(totalLiability) },
        { label: "Unrecovered Advances", value: summaryLoading || error ? "—" : formatPaise(totalAdvances) },
      ]}
    >
      <div className="space-y-6 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <AdminFilterToolbar
          search={query} onSearchChange={(value) => { if (value !== query) { listRequest.current += 1; setListLoading(true); } setQuery(value); setPage(1); }} searchPlaceholder="Search entry, worker, project or reference…"
          datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo}
          onDateFromChange={(value) => { setDateFrom(value); setPage(1); }} onDateToChange={(value) => { setDateTo(value); setPage(1); }}
          division={division} onDivisionChange={(value) => { setDivision(value); setPage(1); }}
          status={typeFilter} statuses={(["SALARY_ACCRUAL", "PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADVANCE_GIVEN", "ADVANCE_RECOVERY", "ADJUSTMENT", "PAYOUT"] as const).map((value) => ({ value, label: displayLabel(value) }))}
          onStatusChange={(value) => { setTypeFilter(value as typeof typeFilter); setPage(1); }}
          onClear={() => { setQuery(""); setTypeFilter("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setDivision("COMBINED"); setLinkedProjectId(""); const url = new URL(window.location.href); url.searchParams.delete("projectId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }} onExport={exportLedger}
        />
        <p className="text-slate-500">Balances are all-time for the selected division; a linked project filters the ledger only. Search, date and entry type also filter the ledger, using entry date. Shared entries appear in the combined view.</p>
        {linkedProjectId && <div className="flex items-center gap-3 text-slate-600"><span>Showing payroll entries for the linked project.</span><button type="button" className="font-semibold text-[#124BFF] underline" onClick={() => { setLinkedProjectId(""); const url = new URL(window.location.href); url.searchParams.delete("projectId"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); setPage(1); }}>Show all projects</button></div>}
        {listError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{listError}</p>}

        {/* Worker Balances */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3 px-4">Worker</th>
                <th className="py-3 px-4">Configured Salary</th>
                <th className="py-3 px-4">Earned</th>
                <th className="py-3 px-4">Paid Out</th>
                <th className="py-3 px-4">Advance Bal</th>
                <th className="py-3 px-4">Outstanding Liability</th>
                <th className="py-3 px-4 text-right">Config (MFA)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryLoading || summaries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {summaryLoading ? "Loading worker balances…" : error ? "Worker balances could not be loaded." : "No workers registered yet."}
                  </td>
                </tr>
              ) : (
                summaries.map((w) => (
                  <tr key={w.workerId} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0B1F40]">{w.workerName}</p>
                      <p className="text-[11px] text-slate-400">
                        {w.workerCode} • {w.workerStatus}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono">{formatPaise(w.configuredSalaryPaise)}</td>
                    <td className="py-3 px-4 font-mono font-semibold">{formatPaise(w.earnedCompensationPaise)}</td>
                    <td className="py-3 px-4 font-mono text-emerald-700">{formatPaise(w.actualPayoutPaise)}</td>
                    <td className="py-3 px-4 font-mono text-amber-700">{formatPaise(w.outstandingAdvancePaise)}</td>
                    <td className="py-3 px-4 font-mono font-bold text-rose-700">
                      {formatPaise(w.outstandingLiabilityPaise)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCompModal(w)}
                        className="inline-flex items-center gap-1 text-[#124BFF] font-bold hover:underline cursor-pointer"
                      >
                        <Lock size={12} /> Terms &amp; Bank
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Ledger History */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-100 font-bold text-[#0B1F40]">
            Payroll ledger · {listLoading || listError || searchPending ? "Loading" : `${total} matching entries`}
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-2.5 px-4">Code / Date</th>
                <th className="py-2.5 px-4">Worker</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Project / Division</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4">Reference / Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedLedger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center space-y-3">
                    <p className="text-slate-500">{listLoading || searchPending ? "Loading payroll entries…" : listError ? "Payroll entries could not be loaded." : "No payroll entries match the current filters."}</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setIsEntryOpen(true)}
                        className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Record First Payroll Entry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                displayedLedger.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-4">
                      <p className="font-mono font-bold">{e.entryCode}</p>
                      <p className="text-[11px] text-slate-400">{e.entryDate}</p>
                    </td>
                    <td className="py-2.5 px-4 font-semibold">{e.workerName}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">
                        {displayLabel(e.entryType)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      {e.projectName ? `${e.projectName} (${divisionLabel(e.businessDivision)})` : divisionLabel(e.businessDivision)}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold">{formatPaise(e.amountPaise)}</td>
                    <td className="py-2.5 px-4 text-slate-500">
                      {e.referenceNote || "—"} • {e.actorEmail || "Admin"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-600"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || listLoading || searchPending} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || listLoading || searchPending} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>
      </div>

      {/* Record Payroll Entry Modal */}
      {isEntryOpen && (
        <AdminDialog open onClose={() => { if (!submitting) setIsEntryOpen(false); }} size="medium" label="Record payroll entry">
            <div className="admin-dialog__header">
              <h3 className="text-sm font-bold text-[#0B1F40] flex items-center gap-2">
                <Plus size={15} className="text-[#124BFF]" /> Record Payroll Entry
              </h3>
              <button type="button" onClick={() => setIsEntryOpen(false)} disabled={submitting} aria-label="Close payroll form" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRecordEntry} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3 text-xs">
              {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{error}</p>}
              {payrollRequestStarted && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">The previous request may have completed. Its details are locked; retry the same request or check the payroll ledger and audit history before starting another. Refreshing or leaving this page clears the retry details.<button type="button" disabled={submitting} onClick={startSeparatePayrollEntry} className="ml-2 font-bold underline">Start a separate entry</button></div>}
              <fieldset disabled={payrollRequestStarted} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Worker *</label>
                <select
                  required
                  value={workerId}
                  onChange={(e) => setWorkerId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select a worker</option>
                  {summaries.map((w) => (
                    <option key={w.workerId} value={w.workerId}>
                      {w.workerName} ({w.workerStatus}) — Due: {formatPaise(w.outstandingLiabilityPaise)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Entry Type *</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as PayrollEntryType)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="SALARY_ACCRUAL">Salary Accrual</option>
                    <option value="PROJECT_COMPENSATION">Project Compensation</option>
                    <option value="INCENTIVE_ACCRUAL">Incentive Accrual</option>
                    <option value="ADVANCE_GIVEN">Worker Advance</option>
                    <option value="ADVANCE_RECOVERY">Advance Recovery</option>
                    <option value="ADJUSTMENT">Adjustment</option>
                    <option value="PAYOUT">Actual Payout</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Division *</label>
                  <select
                    value={entryDivision}
                    onChange={(e) => setEntryDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT" | "SHARED")}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="WEB_DEV">WEB_DEV</option>
                    <option value="DIGITAL_MKT">DIGITAL_MKT</option>
                    <option value="SHARED">SHARED</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                  <NumericInput
                    required
                    min={1}
                    value={amountRupees}
                    onValueChange={setAmountRupees}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    {orderPaymentMethods([{ value: "BANK_TRANSFER", label: "Bank Transfer / UPI" }, { value: "CASH", label: "Cash" }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    <option value="INTERNAL_RECOVERY">Internal Recovery</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Project Allocation (Optional)</label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">General / Non-Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Reference / UTR / Notes"
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              </fieldset>
              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsEntryOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                >
                  {submitting ? "Saving..." : payrollRequestStarted ? "Retry saving" : "Save Entry"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}

      {/* Effective-Dated Compensation Config Modal */}
      {compWorker && !mfaRequired && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40] flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#124BFF]" />
                {compWorker.workerName} — Compensation &amp; Payout Terms
              </h3>
              <button type="button" onClick={() => setCompWorker(null)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveCompConfig} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Effective From *</label>
                  <input
                    type="date"
                    required
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Monthly Salary (₹)</label>
                  <NumericInput
                    min={0}
                    value={salaryRupees}
                    onValueChange={setSalaryRupees}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Project Comp (₹)</label>
                  <NumericInput
                    min={0}
                    value={projCompRupees}
                    onValueChange={setProjCompRupees}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Fixed Inc (₹)</label>
                  <NumericInput
                    min={0}
                    value={fixedIncRupees}
                    onValueChange={setFixedIncRupees}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Inc %</label>
                  <NumericInput
                    fieldSize="compact"
                    min={0}
                    max={100}
                    step="0.5"
                    value={pctIncentive}
                    onValueChange={setPctIncentive}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Bank Name"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="Account Number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="IFSC Code"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="UPI ID"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="text"
                placeholder="Approved terms & notes"
                value={approvedTerms}
                onChange={(e) => setApprovedTerms(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold flex items-center gap-1.5"
                >
                  <CheckCircle2 size={14} /> {submitting ? "Saving..." : "Save Effective Config"}
                </button>
              </div>
            </form>

            {compHistory.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="font-bold text-slate-700">Preserved Configuration History</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {compHistory.map((h) => (
                    <div key={h.id} className="p-2 rounded bg-slate-50 border border-slate-100 flex justify-between">
                      <span>
                        {h.effectiveFrom} {h.effectiveTo ? `→ ${h.effectiveTo}` : "(Current)"}
                      </span>
                      <span className="font-mono font-bold">
                        Salary {formatPaise(h.monthlySalaryPaise)} | Proj {formatPaise(h.projectCompensationPaise)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <MfaStepUpDialog
        isOpen={showMfaDialog}
        onClose={() => setShowMfaDialog(false)}
        onSuccess={() => {
          if (compWorker) openCompModal(compWorker);
        }}
      />
    </AdminModulePage>
  );
}
