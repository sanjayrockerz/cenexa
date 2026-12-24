"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { ProjectAgreementField } from "@/components/admin/project-agreement-field";
import { ProjectEntity, WorkerEntity, AdvanceOrderEntity, RefundEntity, formatPaise } from "@/types/admin";
import {
  getProjectById,
  updateProject,
  reassignProjectManager,
  updateProjectMilestoneStatus,
  addProjectMilestone,
  editProjectMilestone,
  addProjectWorkerAssignment,
  removeProjectWorkerAssignment,
} from "@/lib/data/projects";
import { getWorkers } from "@/lib/data/workers";
import { getInvoices } from "@/lib/data/invoices";
import { getPayments } from "@/lib/data/payments";
import { getAdvanceOrders, getProjectAdvanceAllocations } from "@/lib/data/advances";
import { getRefunds } from "@/lib/data/refunds";
import { reconcileProjectBilling } from "@/lib/admin-controls/project-reconciliation";
import { getExpenses } from "@/lib/data/expenses";
import { getWorkerPayrollLedger, type WorkerPayrollEntryEntity } from "@/lib/data/payroll";
import { getCustomerResponsibilityHistory } from "@/lib/data/agreements";
import {
  ArrowLeft,
  Users,
  AlertCircle,
  Pencil,
  X,
  CheckCircle2,
} from "lucide-react";
import { displayLabel } from "@/lib/admin-controls/display-labels";


export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [project, setProject] = useState<ProjectEntity | null>(null);
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [pmHistory, setPmHistory] = useState<Record<string, unknown>[]>([]);
  const [projectInvoices, setProjectInvoices] = useState<Awaited<ReturnType<typeof getInvoices>>>([]);
  const [projectPayments, setProjectPayments] = useState<Awaited<ReturnType<typeof getPayments>>>([]);
  const [projectAdvances, setProjectAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [projectRefunds, setProjectRefunds] = useState<RefundEntity[]>([]);
  const [advanceAllocations, setAdvanceAllocations] = useState<Awaited<ReturnType<typeof getProjectAdvanceAllocations>>>([]);
  const [projectExpenses, setProjectExpenses] = useState<Awaited<ReturnType<typeof getExpenses>>>([]);
  const [projectPayroll, setProjectPayroll] = useState<WorkerPayrollEntryEntity[]>([]);
  const [selectedPmId, setSelectedPmId] = useState("");
  const [pmReason, setPmReason] = useState("");
  const [pmSaving, setPmSaving] = useState(false);
  const [pmMessage, setPmMessage] = useState<string | null>(null);
  const [pmError, setPmError] = useState<string | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneDate, setNewMilestoneDate] = useState(new Date().toISOString().slice(0, 10));
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [editMilestoneTitle, setEditMilestoneTitle] = useState("");
  const [editMilestoneDate, setEditMilestoneDate] = useState("");
  const [assignWorkerId, setAssignWorkerId] = useState("");
  const [assignWorkerRole, setAssignWorkerRole] = useState("Execution Engineer");
  const [workerError, setWorkerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editTargetDate, setEditTargetDate] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const fetchProject = async () => {
    if (!projectId) return;
    setLoadError(null);
    try {
    const [p, wrks] = await Promise.all([
      getProjectById(projectId),
      getWorkers({ status: "ACTIVE" }),
    ]);
    setProject(p);
    setWorkers(wrks);
    if (p) {
      setSelectedPmId(p.projectManagerId || wrks[0]?.id || "");
      const [hist, invs, pays, advances, refunds, allocations, exps, payroll] = await Promise.all([
        getCustomerResponsibilityHistory(p.customerId).catch(() => []),
        getInvoices({ projectId: p.id }),
        getPayments(undefined, p.customerId),
        getAdvanceOrders(undefined, p.customerId),
        getRefunds(undefined, p.customerId),
        getProjectAdvanceAllocations(p.id),
        getExpenses(undefined, undefined, [p.id]),
        getWorkerPayrollLedger({ projectId: p.id }),
      ]);
      setPmHistory(
        (hist as Record<string, unknown>[]).filter(
          (h) => String(h.responsibility_type) === "PROJECT_MANAGER"
        )
      );
      const invoiceIds = new Set(invs.map((invoice) => invoice.id));
      const relatedAdvances = advances.filter((advance) => advance.projectId === p.id || Boolean(advance.invoiceId && invoiceIds.has(advance.invoiceId)));
      const advanceIds = new Set(relatedAdvances.map((advance) => advance.id));
      setProjectInvoices(invs);
      setProjectAdvances(relatedAdvances);
      setProjectPayments(pays.filter((payment) => Boolean(payment.projectId === p.id || (payment.invoiceId && invoiceIds.has(payment.invoiceId)) || (payment.advanceId && advanceIds.has(payment.advanceId)))));
      setProjectRefunds(refunds.filter((refund) => Boolean((refund.invoiceId && invoiceIds.has(refund.invoiceId)) || (refund.advanceId && advanceIds.has(refund.advanceId)))));
      setAdvanceAllocations(allocations);
      setProjectExpenses(exps.filter((expense) => expense.projectId === p.id));
      setProjectPayroll(payroll);
    }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load project details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProject();
  }, [projectId]);

  const openEditProject = () => {
    if (!project) return;
    setEditName(project.name);
    setEditDescription(project.description || "");
    setEditStartDate(project.startDate || "");
    setEditTargetDate(project.expectedCompletionDate || "");
    setEditNotes(project.notes || "");
    setEditError(null);
    setEditOpen(true);
  };

  const handleEditProject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!project || editSaving) return;
    if (editTargetDate < editStartDate) {
      setEditError("Target date must be on or after the start date.");
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      const result = await updateProject(project.id, {
        name: editName,
        description: editDescription,
        startDate: editStartDate,
        expectedCompletionDate: editTargetDate,
        notes: editNotes,
      }, project.updatedAt);
      if (!result.success) {
        setEditError(result.error || "The project could not be updated.");
        return;
      }
      setEditOpen(false);
      await fetchProject();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "The project could not be updated.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleReassignPm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !selectedPmId || pmSaving) return;
    setPmSaving(true);
    setPmMessage(null);
    setPmError(null);
    try {
      const res = await reassignProjectManager(project.id, selectedPmId, pmReason);
      if (!res.success) {
        setPmError(res.error || "Failed to reassign project manager.");
      } else {
        setPmReason("");
        setPmMessage("Project manager updated and recorded in history.");
        await fetchProject();
      }
    } finally {
      setPmSaving(false);
    }
  };

  const handleMilestoneChange = async (
    milestoneId: string,
    status: "PENDING" | "IN_PROGRESS" | "COMPLETED"
  ) => {
    if (!project) return;
    setMilestoneNotice(null);
    const res = await updateProjectMilestoneStatus(project.id, milestoneId, status);
    if (!res.success) {
      setMilestoneNotice(res.error || "Failed to update milestone.");
    } else if (status === "COMPLETED" && (res.createdOccurrences || 0) > 0) {
      setMilestoneNotice(`Milestone completed and ${res.createdOccurrences} billable occurrence(s) queued for invoicing.`);
    } else if (status === "COMPLETED") {
      setMilestoneNotice("Milestone marked COMPLETED.");
    }
    await fetchProject();
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newMilestoneTitle.trim()) return;
    setMilestoneNotice(null);
    const res = await addProjectMilestone(project.id, {
      title: newMilestoneTitle,
      targetDate: newMilestoneDate,
    });
    if (!res.success) {
      setMilestoneNotice(res.error || "Could not add milestone.");
      return;
    }
    setNewMilestoneTitle("");
    setMilestoneNotice("Milestone added.");
    await fetchProject();
  };

  const handleSaveMilestoneEdit = async (milestoneId: string) => {
    if (!project || !editMilestoneTitle.trim()) return;
    const res = await editProjectMilestone(project.id, milestoneId, {
      title: editMilestoneTitle,
      targetDate: editMilestoneDate,
    });
    if (!res.success) {
      setMilestoneNotice(res.error || "Could not update milestone.");
      return;
    }
    setEditingMilestoneId(null);
    await fetchProject();
  };

  const handleAddWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !assignWorkerId) return;
    setWorkerError(null);
    const res = await addProjectWorkerAssignment(project.id, assignWorkerId, assignWorkerRole);
    if (!res.success) {
      setWorkerError(res.error || "Failed to assign worker.");
      return;
    }
    setAssignWorkerId("");
    await fetchProject();
  };

  const handleRemoveWorker = async (workerId: string) => {
    if (!project) return;
    const reason = window.prompt("Why are you removing this worker from the project?");
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setWorkerError("Enter a removal reason with at least 3 characters.");
      return;
    }
    setWorkerError(null);
    const res = await removeProjectWorkerAssignment(project.id, workerId, reason);
    if (!res.success) {
      setWorkerError(res.error || "Failed to remove worker.");
      return;
    }
    await fetchProject();
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Loading project details...</div>;
  }

  if (loadError) {
    return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"><p>Project details could not be loaded. {loadError}</p><button type="button" onClick={() => { setLoading(true); void fetchProject(); }} className="mt-3 rounded-lg bg-white px-3 py-2 font-semibold text-rose-800 ring-1 ring-rose-200">Try again</button></div>;
  }

  if (!project) {
    return (
      <div className="p-8 text-center space-y-3">
        <AlertCircle size={32} className="text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">Project Not Found</h2>
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#124BFF] text-white text-xs font-bold"
        >
          <ArrowLeft size={14} /> Back to Projects
        </Link>
      </div>
    );
  }

  const reconciliation = reconcileProjectBilling({
    projectId: project.id,
    contractValuePaise: project.agreedValuePaise,
    invoices: projectInvoices.map((invoice) => ({ id: invoice.id, invoiceType: invoice.invoiceType, status: invoice.status, totalPaise: invoice.totalPaise, balancePaise: invoice.balancePaise })),
    payments: projectPayments.map((payment) => ({ id: payment.id, projectId: payment.projectId, invoiceId: payment.invoiceId, advanceId: payment.advanceId, amountPaise: payment.amountPaise })),
    advances: projectAdvances.map((advance) => ({ id: advance.id, receivedPaise: advance.receivedPaise })),
    refunds: projectRefunds.map((refund) => ({ invoiceId: refund.invoiceId, advanceId: refund.advanceId, refundAmountPaise: refund.refundAmountPaise, refundMode: refund.refundMode, status: refund.status })),
    allocations: advanceAllocations.map((allocation) => ({ advanceId: allocation.advanceId, invoiceProjectId: allocation.invoiceProjectId, amountPaise: allocation.amountPaise })),
  });
  const issuedPaise = reconciliation.normalInvoiceTotalPaise;
  const collectedPaise = reconciliation.receivedPaise;
  const receivablePaise = reconciliation.invoiceOutstandingPaise;
  const earnedCompensationPaise = projectPayroll.filter((entry) => ["PROJECT_COMPENSATION", "INCENTIVE_ACCRUAL", "ADJUSTMENT"].includes(entry.entryType)).reduce((sum, entry) => sum + entry.amountPaise, 0);
  const paidCompensationPaise = projectPayroll.filter((entry) => entry.entryType === "PAYOUT").reduce((sum, entry) => sum + entry.amountPaise, 0);
  const invoiceById = new Map(projectInvoices.map((invoice) => [invoice.id, invoice]));
  const advanceById = new Map(projectAdvances.map((advance) => [advance.id, advance]));
  const historyEvents = [
    ...projectPayments.map((payment) => {
      const invoice = payment.invoiceId ? invoiceById.get(payment.invoiceId) : undefined;
      const advance = payment.advanceId ? advanceById.get(payment.advanceId) : undefined;
      const isAdvanceReceipt = Boolean(advance || invoice?.invoiceType === "ADVANCE_INVOICE");
      return {
        id: `payment-${payment.id}`,
        date: payment.paymentDate,
        reference: advance?.advanceNumber || payment.invoiceNumber || payment.paymentNumber,
        type: isAdvanceReceipt ? "Advance received" : "Invoice payment",
        method: payment.paymentMode.replaceAll("_", " "),
        amountPaise: payment.amountPaise,
        paymentId: payment.id,
        invoiceId: invoice?.id,
        advanceId: advance?.id,
      };
    }),
    ...projectRefunds.filter((refund) => refund.status === "PROCESSED").map((refund) => ({
      id: `refund-${refund.id}`,
      date: refund.processedAt,
      reference: refund.refundNumber,
      type: refund.refundMode === "CREDIT_NOTE" ? "Credit note" : "Refund",
      method: refund.refundMode.replaceAll("_", " "),
      amountPaise: -refund.refundAmountPaise,
      paymentId: undefined,
      invoiceId: refund.invoiceId || undefined,
      advanceId: refund.advanceId,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const historyNetPaise = historyEvents.reduce((sum, event) => sum + (event.type === "Credit note" ? 0 : event.amountPaise), 0);
  const historyBalancesReconcile = historyNetPaise === collectedPaise;
  let runningReceivedPaise = 0;
  const historyRows = historyEvents.map((event) => {
    runningReceivedPaise = Math.max(0, runningReceivedPaise + event.amountPaise);
    return { ...event, remainingPaise: historyBalancesReconcile ? Math.max(0, project.agreedValuePaise - runningReceivedPaise) : null };
  }).reverse();
  const invoiceDocuments = projectInvoices.filter((invoice) => invoice.invoiceType !== "ADVANCE_INVOICE");

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
        >
          <ArrowLeft size={14} /> Back to Projects
        </Link>
      </div>

      {/* Project Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B1F40]">{project.name}</h1>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
              project.status === "COMPLETED"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-blue-50 text-[#124BFF] border border-blue-200"
            }`}>
              {displayLabel(project.status)}
            </span>
          </div>
          <p className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
            <span>{project.code}</span>
            <Link className="font-semibold text-[#124BFF] hover:underline" href={`/admin/customers/${project.customerId}`}>{project.customerName}</Link>
            <span>•</span>
            <span>Division: <strong>{project.businessDivision === "WEB_DEV" ? "Web Development" : "Digital Marketing"}</strong></span>
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3 sm:gap-6">
            <div><span className="block text-slate-500">Project manager</span><strong>{project.projectManagerName || "Not assigned"}</strong></div>
            <div><span className="block text-slate-500">Start date</span><strong>{project.startDate ? new Date(`${project.startDate}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Not set"}</strong></div>
            <div><span className="block text-slate-500">Target date</span><strong>{project.expectedCompletionDate ? new Date(`${project.expectedCompletionDate}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Not set"}</strong></div>
          </div>
        </div>

        <div className="text-left md:text-right">
          <span className="text-[11px] text-slate-400 block font-medium">Agreed Contract Value</span>
          <span className="text-2xl font-extrabold text-[#0B1F40] tabular-nums">
            {formatPaise(project.agreedValuePaise)}
          </span>
          <p className="text-[10px] text-slate-500 mt-0.5">Agreed project value · separate from invoiced revenue</p>
          <div className="mt-3 flex flex-wrap gap-2 md:justify-end">
          <Link
            aria-label="Create invoice for this project"
            href={`/admin/finance/invoices/new?customerId=${encodeURIComponent(project.customerId)}&projectId=${encodeURIComponent(project.id)}`}
            className="inline-flex items-center rounded-lg bg-[#124BFF] px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            Create Invoice
          </Link>
          <button type="button" onClick={openEditProject} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Pencil size={13} /> Edit Project</button>
          <a href="#project-team" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Users size={13} /> Manage Team</a>
          </div>
        </div>
      </div>

      <section id="project-billing" className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#0B1F40]">Project financial summary</h2>
            <p className="mt-1 text-[11px] text-slate-500">Contract balance, issued invoices, and cash receipts are tracked separately.</p>
          </div>
          <div className="flex items-center gap-2">
            {reconciliation.fullyReconciled && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"><CheckCircle2 size={13} /> Project Payments Completed</span>}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 xl:grid-cols-5">
          {[
            ["Project value", formatPaise(project.agreedValuePaise)],
            ["Received", formatPaise(collectedPaise)],
            ["Remaining", formatPaise(reconciliation.remainingProjectPaise)],
            ["Issued invoice value", formatPaise(issuedPaise)],
            ["Invoice balance", formatPaise(receivablePaise)],
          ].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5"><p className="text-[11px] font-medium text-slate-500">{label}</p><p className="mt-1 text-base font-bold tabular-nums text-slate-900">{value}</p></div>)}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-[11px]">
          <span className="text-slate-500">Payment status: <strong className="text-slate-800">{displayLabel(reconciliation.paymentStatus)}</strong></span>
          <span className="text-slate-500">Advance received: <strong className="tabular-nums text-slate-800">{formatPaise(reconciliation.advanceReceivedPaise)}</strong></span>
          <span className="text-slate-500">Advance applied here: <strong className="tabular-nums text-slate-800">{formatPaise(reconciliation.appliedAdvancePaise)}</strong></span>
          <span className="text-slate-500">Unapplied advance: <strong className="tabular-nums text-slate-800">{formatPaise(reconciliation.unappliedAdvancePaise)}</strong></span>
        </div>
        {reconciliation.allocatedOutsideProjectPaise > 0 && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{formatPaise(reconciliation.allocatedOutsideProjectPaise)} from this project&apos;s advances is allocated to another project&apos;s invoice. Review the allocation before closing this project.</p>}
        {reconciliation.cashRefundPaise > 0 && <p className="mt-2 text-[11px] text-slate-500">Processed cash refunds: <strong className="tabular-nums text-slate-700">{formatPaise(reconciliation.cashRefundPaise)}</strong></p>}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="text-sm font-extrabold text-[#0B1F40]">Advances</h2><p className="mt-1 text-[11px] text-slate-500">Receipts and allocations tied to this project.</p></div><Link href="/admin/finance/advances" className="shrink-0 text-xs font-bold text-[#124BFF] hover:underline">Open advances</Link></div>
          {projectAdvances.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-xs text-slate-500">No advance orders are linked to this project.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[590px] text-xs"><thead><tr className="border-b border-slate-200 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">Reference</th><th className="px-2 py-2 text-right">Value</th><th className="px-2 py-2 text-right">Received</th><th className="px-2 py-2 text-right">Applied</th><th className="px-2 py-2 text-right">Available</th><th className="py-2 pl-2">Status</th><th className="py-2 pl-2">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{projectAdvances.map((advance) => {
            const applied = advanceAllocations.filter((allocation) => allocation.advanceId === advance.id).reduce((sum, allocation) => sum + allocation.amountPaise, 0);
            const available = Math.max(0, advance.receivedPaise - applied);
            return <tr key={advance.id}><td className="py-2.5 pr-3 font-semibold text-slate-900">{advance.advanceNumber}<span className="mt-0.5 block text-[10px] font-normal text-slate-500">Order {displayLabel(advance.status)}</span></td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(advance.totalOrderValuePaise)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(advance.receivedPaise)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(applied)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(available)}</td><td className="py-2.5 pl-2 text-slate-600">{displayLabel(advance.status)}</td><td className="py-2.5 pl-2"><Link className="font-semibold text-[#124BFF] hover:underline" href={`/admin/finance/advances?advanceId=${encodeURIComponent(advance.id)}`}>View</Link>{advance.invoiceId && <a className="ml-2 font-semibold text-[#124BFF] hover:underline" href={`/api/admin/invoices/${encodeURIComponent(advance.invoiceId)}/pdf`} download={`Advance-${advance.advanceNumber}.pdf`}>PDF</a>}</td></tr>;
          })}</tbody></table></div>}
          {reconciliation.allocatedOutsideProjectPaise > 0 && <p className="mt-3 text-[11px] text-amber-800">Available amounts above exclude allocations made to other project invoices.</p>}
        </section>

        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3"><h2 className="text-sm font-extrabold text-[#0B1F40]">Project invoices</h2><p className="mt-1 text-[11px] text-slate-500">Advance documents are listed in the Advances section.</p></div>
          {invoiceDocuments.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-xs text-slate-500">No invoice documents are linked to this project.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[470px] text-xs"><thead><tr className="border-b border-slate-200 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">Invoice</th><th className="px-2 py-2">Date</th><th className="px-2 py-2 text-right">Total</th><th className="px-2 py-2 text-right">Balance</th><th className="px-2 py-2">Status</th><th className="py-2 pl-2">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{invoiceDocuments.map((invoice) => <tr key={invoice.id}><td className="py-2.5 pr-3 font-semibold text-slate-900">{invoice.invoiceNumber}<span className="mt-0.5 block text-[10px] font-normal text-slate-500">{displayLabel(invoice.invoiceType)}</span></td><td className="px-2 py-2.5 text-slate-600">{invoice.issueDate}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(invoice.totalPaise)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(invoice.balancePaise)}</td><td className="px-2 py-2.5 text-slate-600">{displayLabel(invoice.status)}</td><td className="py-2.5 pl-2"><Link className="font-semibold text-[#124BFF] hover:underline" href={`/admin/finance/invoices?invoiceId=${encodeURIComponent(invoice.id)}`}>View</Link>{invoice.status !== "DRAFT" && <a className="ml-2 font-semibold text-[#124BFF] hover:underline" href={`/api/admin/invoices/${encodeURIComponent(invoice.id)}/pdf`} download={`Invoice-${invoice.invoiceNumber}.pdf`}>PDF</a>}</td></tr>)}</tbody></table></div>}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-sm font-extrabold text-[#0B1F40]">Project payment history</h2><p className="mt-1 text-[11px] text-slate-500">Recorded receipts and refunds linked to this project, in date order.</p></div><span className="text-[11px] text-slate-500">{historyRows.length} records</span></div>
        {!historyBalancesReconcile && <p role="status" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">The advance register and linked payment records differ by {formatPaise(Math.abs(collectedPaise - historyNetPaise))}. Project totals use the authoritative advance and invoice records; remaining balance is omitted from individual history rows until details reconcile.</p>}
        {historyRows.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-xs text-slate-500">No linked payment or refund records have been recorded.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-xs"><thead><tr className="border-b border-slate-200 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">Date</th><th className="px-2 py-2">Document reference</th><th className="px-2 py-2">Payment type</th><th className="px-2 py-2">Method</th><th className="px-2 py-2 text-right">Amount</th><th className="px-2 py-2 text-right">Remaining</th><th className="py-2 pl-2">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{historyRows.map((row) => <tr key={row.id}><td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{row.date.slice(0, 10)}</td><td className="px-2 py-2.5 font-semibold text-slate-900">{row.reference}</td><td className="px-2 py-2.5 text-slate-700">{row.type}</td><td className="px-2 py-2.5 text-slate-600">{row.method}</td><td className={`px-2 py-2.5 text-right font-semibold tabular-nums ${row.amountPaise < 0 ? "text-rose-700" : "text-slate-900"}`}>{formatPaise(row.amountPaise)}</td><td className="px-2 py-2.5 text-right tabular-nums text-slate-700">{row.remainingPaise == null ? "—" : formatPaise(row.remainingPaise)}</td><td className="py-2.5 pl-2 whitespace-nowrap">{row.invoiceId && <Link className="font-semibold text-[#124BFF] hover:underline" href={`/admin/finance/invoices?invoiceId=${encodeURIComponent(row.invoiceId)}`}>Invoice</Link>}{row.advanceId && <Link className="font-semibold text-[#124BFF] hover:underline" href={`/admin/finance/advances?advanceId=${encodeURIComponent(row.advanceId)}`}>Advance</Link>}{row.paymentId && <a className="ml-2 font-semibold text-[#124BFF] hover:underline" href={`/api/admin/payments/${encodeURIComponent(row.paymentId)}/receipt`} target="_blank" rel="noreferrer">Receipt PDF</a>}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div><h2 className="text-sm font-extrabold text-[#0B1F40]">Project expenses</h2><p className="mt-1 text-[11px] text-slate-500">Recorded project costs, paid amounts, and outstanding expense balances.</p></div>
          <Link href="/admin/finance/expenses" className="text-xs font-bold text-[#124BFF] hover:underline">Open expense ledger</Link>
        </div>
        {projectExpenses.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-xs text-slate-500">No expenses are linked to this project.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-xs"><thead><tr className="border-b border-slate-200 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">Date</th><th className="px-2 py-2">Expense / payee</th><th className="px-2 py-2">Status</th><th className="px-2 py-2 text-right">Incurred</th><th className="px-2 py-2 text-right">Paid</th><th className="px-2 py-2 text-right">Payable</th></tr></thead><tbody className="divide-y divide-slate-100">{projectExpenses.map((expense) => { const payablePaise = expense.paymentStatus === "REVERSED" ? 0 : Math.max(0, expense.amountPaise - expense.paidPaise); return <tr key={expense.id}><td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{expense.expenseDate.slice(0, 10)}</td><td className="px-2 py-2.5"><span className="font-semibold text-slate-900">{expense.vendorName}</span><span className="mt-0.5 block text-[10px] text-slate-500">{expense.expenseNumber} · {displayLabel(expense.category)}</span></td><td className="px-2 py-2.5 text-slate-600">{displayLabel(expense.paymentStatus)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(expense.amountPaise)}</td><td className="px-2 py-2.5 text-right tabular-nums">{formatPaise(expense.paidPaise)}</td><td className="px-2 py-2.5 text-right font-semibold tabular-nums">{formatPaise(payablePaise)}</td></tr>; })}</tbody></table></div>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#0B1F40]">Contractor compensation &amp; payouts</h2>
            <p className="text-[11px] text-slate-500">Accrued cost is separate from actual cash paid.</p>
          </div>
          <Link href={`/admin/finance/payroll?projectId=${encodeURIComponent(project.id)}`} className="text-xs font-bold text-[#124BFF] hover:underline">Open payroll ledger →</Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-lg bg-slate-50 p-3"><span className="text-slate-500">Earned compensation</span><strong className="mt-1 block text-slate-900 tabular-nums">{formatPaise(earnedCompensationPaise)}</strong></div>
          <div className="rounded-lg bg-emerald-50 p-3"><span className="text-slate-500">Actual payouts</span><strong className="mt-1 block text-emerald-700 tabular-nums">{formatPaise(paidCompensationPaise)}</strong></div>
          <div className="rounded-lg bg-amber-50 p-3"><span className="text-slate-500">Contractor payable</span><strong className="mt-1 block text-amber-700 tabular-nums">{formatPaise(Math.max(0, earnedCompensationPaise - paidCompensationPaise))}</strong></div>
        </div>
      </section>

      {/* Main Grid: Services, Milestones, Team */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Assigned Services & Description */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Services &amp; Deliverables
            </h3>
            <div className="divide-y divide-slate-100">
              {project.services.map((s) => (
                <div key={s.id || s.serviceId} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{s.serviceName}</p>
                    <span className="text-[11px] text-slate-400 capitalize">
                      Timeline: {displayLabel(s.billingTimeline)} • Qty: {s.quantity}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900 tabular-nums">{formatPaise(s.subtotalPaise)}</p>
                    <span className="text-[10px] text-slate-400">@{formatPaise(s.agreedRatePaise)}/unit</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Project Scope &amp; Deliverables
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{project.description}</p>
            {project.notes && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-500">
                <strong>Notes:</strong> {project.notes}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Milestones & Team */}
        <div id="project-team" className="space-y-6 scroll-mt-24">
          {/* Milestones Card */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Project timeline
            </h3>
            {project.status === "COMPLETED" && project.milestones.some((milestone) => milestone.status !== "COMPLETED") && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Project completion and milestone status require review.</p>}
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs"><div><span className="block text-slate-500">Start date</span><strong className="text-slate-900">{project.startDate || "Not set"}</strong></div><div><span className="block text-slate-500">Target date</span><strong className="text-slate-900">{project.expectedCompletionDate || "Not set"}</strong></div></div>
            {milestoneNotice && (
              <div className="p-2 rounded bg-blue-50 border border-blue-200 text-[11px] text-blue-800 font-semibold">
                {milestoneNotice}
              </div>
            )}
            <div className="space-y-2.5">
              {project.milestones.length === 0 && <p className="text-xs text-slate-500">No milestones have been added yet.</p>}
              {project.milestones.map((m) => (
                <div key={m.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 space-y-2 text-xs">
                  {editingMilestoneId === m.id ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={editMilestoneTitle}
                        onChange={(e) => setEditMilestoneTitle(e.target.value)}
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={editMilestoneDate}
                          onChange={(e) => setEditMilestoneDate(e.target.value)}
                          className="flex-1 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveMilestoneEdit(m.id)}
                          className="h-8 px-2.5 rounded bg-[#124BFF] text-white font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMilestoneId(null)}
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">{m.title}</p>
                        <span className="text-[11px] text-slate-400">Target: {m.targetDate}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMilestoneId(m.id);
                            setEditMilestoneTitle(m.title);
                            setEditMilestoneDate(m.targetDate);
                          }}
                          className="h-7 px-2 rounded border border-slate-200 bg-white text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <select
                          aria-label={`Milestone status for ${m.title}`}
                          value={m.status}
                          onChange={(e) =>
                            handleMilestoneChange(
                              m.id,
                              e.target.value as "PENDING" | "IN_PROGRESS" | "COMPLETED"
                            )
                          }
                          className="h-7 px-2 rounded-lg border border-slate-200 bg-white text-[10px] font-bold"
                        >
                          <option value="PENDING">Pending</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <form onSubmit={handleAddMilestone} className="pt-2 border-t border-slate-100 flex flex-col gap-2 text-xs">
              <div className="flex flex-col gap-1.5 sm:flex-row">
                <input
                  type="text"
                  placeholder="New milestone title"
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  value={newMilestoneDate}
                  onChange={(e) => setNewMilestoneDate(e.target.value)}
                  className="h-8 px-2 rounded-lg border border-slate-200"
                />
              </div>
              <button
                type="submit"
                disabled={!newMilestoneTitle.trim()}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-50"
              >
                + Add Milestone
              </button>
            </form>
          </div>

          {/* Dedicated Project Manager Reassignment (G2.1) */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Project Manager &amp; Reassignment
            </h3>
            <p className="text-xs text-slate-600">
              Current PM:{" "}
              <strong>
                {workers.find((w) => w.id === project.projectManagerId)?.fullName ||
                  project.projectManagerName ||
                  "Unassigned"}
              </strong>
            </p>
            {pmMessage && (
              <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-700 font-semibold">
                {pmMessage}
              </div>
            )}
            {pmError && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-semibold">
                {pmError}
              </div>
            )}
            <form onSubmit={handleReassignPm} className="space-y-2 text-xs">
              <select
                value={selectedPmId}
                onChange={(e) => setSelectedPmId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Select active worker</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.fullName} ({w.designation})
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Reason for reassignment"
                value={pmReason}
                onChange={(e) => setPmReason(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200"
              />
              <button
                type="submit"
                disabled={!selectedPmId || pmSaving}
                className="w-full h-9 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                {pmSaving ? "Reassigning..." : "Reassign Project Manager"}
              </button>
            </form>
            {pmHistory.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                <p className="font-bold text-slate-700">Assignment History</p>
                {pmHistory.slice(0, 5).map((h, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{String(h.reason || "Reassigned")}</span>
                    <span className="font-mono">{String(h.created_at || "").slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assigned Workers */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Assigned Engineers
            </h3>
            {workerError && (
              <div className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-semibold">
                {workerError}
              </div>
            )}
            <div className="space-y-2 text-xs">
              {project.assignedWorkers.map((w) => (
                <div key={w.workerId} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-100 text-[#124BFF] font-bold text-xs flex items-center justify-center">
                      {w.workerName.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{w.workerName}</p>
                      <span className="text-[10px] text-slate-400">{w.role}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveWorker(w.workerId)}
                    className="px-2 py-1 rounded border border-rose-200 text-[10px] font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddWorker} className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <select
                value={assignWorkerId}
                onChange={(e) => setAssignWorkerId(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Assign active worker...</option>
                {workers
                  .filter((w) => !project.assignedWorkers.some((aw) => aw.workerId === w.id))
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName} ({w.designation})
                    </option>
                  ))}
              </select>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Role / Responsibility"
                  value={assignWorkerRole}
                  onChange={(e) => setAssignWorkerRole(e.target.value)}
                  className="flex-1 h-8 px-2 rounded-lg border border-slate-200"
                />
                <button
                  type="submit"
                  disabled={!assignWorkerId || !assignWorkerRole.trim()}
                  className="h-8 px-3 rounded-lg bg-[#124BFF] text-white font-semibold disabled:opacity-50"
                >
                  Assign
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {editOpen && <AdminDialog open onClose={() => { if (!editSaving) setEditOpen(false); }} size="large" label="Edit project">
        <form onSubmit={handleEditProject} className="admin-dialog__form">
          <header className="admin-dialog__header">
            <div><h2 className="text-lg font-bold text-[#0B1F40]">Edit Project</h2><p className="mt-1 text-xs text-slate-500">{project.code} · {project.customerName}</p></div>
            <button type="button" aria-label="Close edit project" disabled={editSaving} onClick={() => setEditOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button>
          </header>
          <div className="admin-dialog__body space-y-5">
            <section className="admin-form-section"><h3 className="admin-form-section__title">Project information</h3><div className="admin-form-grid">
              <div className="admin-form-field admin-form-span"><label htmlFor="edit-project-name">Project name *</label><input id="edit-project-name" required minLength={2} maxLength={160} value={editName} onChange={(event) => setEditName(event.target.value)} /></div>
              <div className="admin-form-field"><label htmlFor="edit-project-start">Start date *</label><input id="edit-project-start" type="date" required value={editStartDate} onChange={(event) => setEditStartDate(event.target.value)} /></div>
              <div className="admin-form-field"><label htmlFor="edit-project-target">Target date *</label><input id="edit-project-target" type="date" required min={editStartDate || undefined} value={editTargetDate} onChange={(event) => setEditTargetDate(event.target.value)} /></div>
              <div className="admin-form-field admin-form-span"><label htmlFor="edit-project-description">Scope and deliverables</label><textarea id="edit-project-description" rows={4} maxLength={5000} value={editDescription} onChange={(event) => setEditDescription(event.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-sm" /></div>
              <div className="admin-form-field admin-form-span"><label htmlFor="edit-project-notes">Internal notes <span className="font-normal text-slate-500">(optional)</span></label><textarea id="edit-project-notes" rows={3} maxLength={3000} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} className="w-full rounded-lg border border-slate-200 p-3 text-sm" /></div>
              <div className="admin-form-field admin-form-span"><label className="mb-1 block text-xs font-semibold">Agreement attachment</label><ProjectAgreementField projectId={project.id} /></div>
            </div></section>
            <p className="rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">Existing service price snapshots and delivery milestones are preserved. Use the project timeline controls to edit milestones.</p>
            {editError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-800">{editError}</p>}
          </div>
          <footer className="admin-dialog__footer"><button type="button" disabled={editSaving} onClick={() => setEditOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button><button type="submit" disabled={editSaving || !editName.trim() || !editStartDate || !editTargetDate} className="rounded-lg bg-[#155dfc] px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{editSaving ? "Saving…" : "Save Project"}</button></footer>
        </form>
      </AdminDialog>}
    </div>
  );
}
