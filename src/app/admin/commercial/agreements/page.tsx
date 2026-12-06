"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileSignature,
  Pause,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { NumericInput } from "@/components/ui/numeric-input";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getProjects } from "@/lib/data/projects";
import { getWorkers } from "@/lib/data/workers";
import {
  amendAgreement,
  createAgreement,
  getAgreements,
  getBillingExecutionJobs,
  invoiceBillingOccurrence,
  processDueAgreementBilling,
  reassignAgreementOwner,
  renewAgreement,
  transitionAgreement,
  type AgreementInput,
} from "@/lib/data/agreements";
import type {
  CommercialAgreementEntity,
  CustomerEntity,
  ProjectEntity,
  ServiceEntity,
  WorkerEntity,
} from "@/types/admin";

const today = new Date().toISOString().slice(0, 10);
type Frequency = "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
type Trigger = "SCHEDULED" | "MILESTONE" | "MANUAL";

interface DraftComponent {
  id: string;
  serviceId?: string;
  description: string;
  amountRupees: number;
  quantity: number;
  frequency: Frequency;
  billingTrigger: Trigger;
  milestoneId?: string;
  startDate: string;
  firstBillingDate: string;
  endDate?: string;
  dueTermsDays: number;
}

export default function AgreementsPage() {
  const [agreements, setAgreements] = useState<CommercialAgreementEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [jobs, setJobs] = useState<Awaited<ReturnType<typeof getBillingExecutionJobs>>>([]);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const createRequestKey = useRef<string | null>(null);

  // Owner Reassignment Modal
  const [ownerModalAgreement, setOwnerModalAgreement] = useState<CommercialAgreementEntity | null>(null);
  const [newOwnerId, setNewOwnerId] = useState("");
  const [ownerReason, setOwnerReason] = useState("");

  const [form, setForm] = useState({
    customerId: "",
    projectId: "",
    responsibleWorkerId: "",
    name: "",
    arrangementType: "HYBRID" as AgreementInput["arrangementType"],
    businessDivision: "WEB_DEV" as AgreementInput["businessDivision"],
    startDate: today,
    endDate: "",
    paymentTermsDays: 15,
    renewalType: "NONE" as AgreementInput["renewalType"],
  });

  const [components, setComponents] = useState<DraftComponent[]>([
    {
      id: "comp-1",
      description: "",
      amountRupees: 0,
      quantity: 1,
      frequency: "ONE_TIME",
      billingTrigger: "SCHEDULED",
      startDate: today,
      firstBillingDate: today,
      dueTermsDays: 15,
    },
  ]);

  const load = useCallback(async () => {
    const [list, customerData, srvList, prjList, wrkList, jobList] = await Promise.all([
      getAgreements({ status, search }),
      getCustomers({ status: "ACTIVE", limit: 200 }),
      getServices(),
      getProjects({ division: "ALL" }),
      getWorkers({ status: "ACTIVE" }),
      getBillingExecutionJobs(10).catch(() => []),
    ]);
    setAgreements(list);
    setCustomers(customerData.customers);
    setServices(srvList.filter((s) => s.status === "ACTIVE"));
    setProjects(prjList);
    setWorkers(wrkList);
    setJobs(jobList);
  }, [search, status]);

  const refreshAgreementList = useCallback(async () => {
    setAgreements(await getAgreements({ status, search }));
  }, [search, status]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Could not load agreements."));
  }, [load]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qCus = new URLSearchParams(window.location.search).get("customerId");
      if (qCus) {
        setForm((prev) => ({ ...prev, customerId: qCus }));
        setOpen(true);
      }
    }
  }, []);

  const customerProjects = useMemo(
    () => projects.filter((p) => !form.customerId || p.customerId === form.customerId),
    [projects, form.customerId]
  );

  const selectedProjectMilestones = useMemo(() => {
    const p = projects.find((x) => x.id === form.projectId);
    return p?.milestones || [];
  }, [projects, form.projectId]);

  const metrics = useMemo(() => {
    const active = agreements.filter((a) => a.status === "ACTIVE");
    return [
      { label: "Active agreements", value: String(active.length) },
      { label: "Subscriptions", value: String(active.filter((a) => a.arrangementType === "SAAS").length) },
      {
        label: "Eligible charges",
        value: String(agreements.flatMap((a) => a.occurrences).filter((o) => o.state === "ELIGIBLE").length),
      },
      { label: "Schedule policy", value: "Asia/Kolkata" },
    ];
  }, [agreements]);

  const addComponent = () => {
    setComponents((prev) => [
      ...prev,
      {
        id: `comp-${Date.now()}-${prev.length}`,
        description: "",
        amountRupees: 0,
        quantity: 1,
        frequency: "MONTHLY",
        billingTrigger: "SCHEDULED",
        startDate: form.startDate || today,
        firstBillingDate: form.startDate || today,
        dueTermsDays: Number(form.paymentTermsDays) || 15,
      },
    ]);
  };

  const removeComponent = (id: string) => {
    setComponents((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== id) : prev));
  };

  const moveComponent = (index: number, dir: -1 | 1) => {
    setComponents((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateComponent = (id: string, patch: Partial<DraftComponent>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  async function submit() {
    if (busy) return;
    if (!createRequestKey.current) createRequestKey.current = crypto.randomUUID();
    setBusy(true);
    setError(null);
    setMessage(null);
    const payloadComponents: AgreementInput["components"] = components.map((c) => ({
      serviceId: c.serviceId || undefined,
      description: c.description.trim(),
      amountPaise: Math.round(Number(c.amountRupees) * 100),
      quantity: Math.max(1, Number(c.quantity) || 1),
      frequency: c.frequency,
      billingTrigger: c.billingTrigger,
      milestoneId: c.billingTrigger === "MILESTONE" ? c.milestoneId || undefined : undefined,
      anchorDate: c.firstBillingDate || c.startDate || form.startDate,
      startDate: c.startDate || form.startDate,
      endDate: c.endDate || undefined,
      dueTermsDays: Number(c.dueTermsDays) || Number(form.paymentTermsDays) || 15,
    }));

    try {
      const result = await createAgreement({
        idempotencyKey: createRequestKey.current,
        customerId: form.customerId,
        projectId: form.projectId || undefined,
        responsibleWorkerId: form.responsibleWorkerId || undefined,
        name: form.name,
        arrangementType: form.arrangementType,
        businessDivision: form.businessDivision,
        startDate: form.startDate,
        endDate: form.endDate || undefined,
        paymentTermsDays: Number(form.paymentTermsDays),
        renewalType: form.renewalType,
        components: payloadComponents,
      });
      if (!result.success) {
        setError(result.error || "Could not create agreement. Your entries are preserved; retry safely.");
        return;
      }
      setMessage(`Agreement ${result.agreementCode || "created"} saved as draft.`);
      createRequestKey.current = null;
      setOpen(false);
      await refreshAgreementList();
    } catch (saveError) {
      setError(saveError instanceof Error ? `${saveError.message}. Your entries are preserved; retry safely.` : "Could not save agreement. Your entries are preserved; retry safely.");
    } finally {
      setBusy(false);
    }
  }

  async function runBilling() {
    setBusy(true);
    setError(null);
    const result = await processDueAgreementBilling();
    setBusy(false);
    if (!result.success) setError(result.error || "Billing run failed.");
    else {
      setMessage(`${result.generated} billable occurrence(s) generated safely.`);
      await refreshAgreementList();
    }
  }

  async function runAmendment(a: CommercialAgreementEntity) {
    const reason = window.prompt("Amendment reason");
    if (!reason) return;
    const result = await amendAgreement(a.id, today, reason);
    if (!result.success) setError(result.error || "Amendment failed.");
    else {
      setMessage(`${a.agreementCode} amended to version ${result.versionNumber}.`);
      await refreshAgreementList();
    }
  }

  async function runRenewal(a: CommercialAgreementEntity) {
    const endDate = window.prompt("New renewal end date (YYYY-MM-DD)", a.endDate || "");
    if (!endDate) return;
    const result = await renewAgreement(a.id, endDate);
    if (!result.success) setError(result.error || "Renewal failed.");
    else {
      setMessage(`${a.agreementCode} renewed through ${result.endDate}.`);
      await refreshAgreementList();
    }
  }

  async function submitOwnerReassign(e: React.FormEvent) {
    e.preventDefault();
    if (!ownerModalAgreement || !newOwnerId) return;
    setBusy(true);
    setError(null);
    const res = await reassignAgreementOwner(ownerModalAgreement.id, newOwnerId, ownerReason);
    setBusy(false);
    if (!res.success) {
      setError(res.error || "Failed to reassign agreement owner.");
      return;
    }
    setMessage(`Agreement ${ownerModalAgreement.agreementCode} owner reassigned.`);
    setOwnerModalAgreement(null);
    setOwnerReason("");
    await refreshAgreementList();
  }

  return (
    <AdminModulePage
      title="Commercial agreements"
      description="Durable agreements, flexible multi-component schedules, milestone triggers, and billable occurrences."
      badge="WORKSPACE / COMMERCIAL"
      primaryActionLabel="New agreement"
      onPrimaryAction={() => {
        createRequestKey.current = null;
        setOpen(true);
        setError(null);
        setMessage(null);
      }}
      stats={metrics}
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:w-80">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search agreements"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search agreement, customer or code"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Filter agreement status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs"
            >
              <option value="ALL">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <button
              type="button"
              onClick={runBilling}
              disabled={busy}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#124BFF] px-3 text-xs font-bold text-white disabled:opacity-50"
            >
              <RefreshCw size={13} /> Run due schedules
            </button>
          </div>
        </div>

        {message && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"
          >
            <CheckCircle2 size={15} />
            {message}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            <XCircle size={15} />
            {error}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[1000px] text-xs">
            <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Agreement</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Components</th>
                <th className="px-4 py-3">Next charge</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agreements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center space-y-3">
                    <p className="text-slate-500">No agreements match the current filters.</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                      >
                        + Create First Agreement
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                agreements.map((a) => {
                  const next = a.schedules
                    .filter((s) => s.status === "ACTIVE")
                    .sort((x, y) => x.nextBillingDate.localeCompare(y.nextBillingDate))[0];
                  const eligible = a.occurrences.find((o) => o.state === "ELIGIBLE");
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#124BFF]">{a.agreementCode}</div>
                        <div className="font-semibold text-slate-900">{a.name}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{a.customerName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">
                          {a.arrangementType}
                        </span>
                        <div className="mt-1 text-[10px] text-slate-400">
                          {a.startDate}
                          {a.endDate ? ` → ${a.endDate}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{a.components.length} independent</div>
                        <div className="text-[10px] text-slate-400">
                          v{a.versionNumber} · {a.occurrences.length} occurrence(s)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{next?.nextBillingDate || "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border px-2 py-1 text-[10px] font-bold ${
                            a.status === "ACTIVE"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : a.status === "PAUSED"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-slate-200 bg-slate-50 text-slate-500"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          {eligible && (
                            <button
                              type="button"
                              title="Create invoice draft from eligible occurrence"
                              onClick={async () => {
                                const result = await invoiceBillingOccurrence(eligible.id);
                                if (!result.success) setError(result.error || "Invoice creation failed.");
                                else setMessage("Invoice draft created from commercial occurrence.");
                                await refreshAgreementList();
                              }}
                              className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                            >
                              <Receipt size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Reassign agreement owner"
                            onClick={() => {
                              setOwnerModalAgreement(a);
                              setNewOwnerId(a.responsibleWorkerId || workers[0]?.id || "");
                            }}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                          >
                            <UserCheck size={14} />
                          </button>
                          <a
                            href={`/api/admin/agreements/${a.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Download Commercial Schedule PDF"
                            className="rounded-lg p-2 text-[#124BFF] hover:bg-blue-50 font-bold text-[11px]"
                          >
                            PDF
                          </a>
                          {a.status === "DRAFT" || a.status === "PAUSED" ? (
                            <button
                              type="button"
                              title="Activate agreement"
                              onClick={async () => {
                                const result = await transitionAgreement(a.id, "ACTIVE");
                                if (!result.success) setError(result.error || "Activation failed.");
                                await refreshAgreementList();
                              }}
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                            >
                              <Play size={14} />
                            </button>
                          ) : a.status === "ACTIVE" ? (
                            <button
                              type="button"
                              title="Pause agreement"
                              onClick={async () => {
                                await transitionAgreement(a.id, "PAUSED");
                                await refreshAgreementList();
                              }}
                              className="rounded-lg p-2 text-amber-600 hover:bg-amber-50"
                            >
                              <Pause size={14} />
                            </button>
                          ) : null}
                          {a.status !== "CANCELLED" && a.status !== "EXPIRED" && (
                            <>
                              <button
                                type="button"
                                title="Amend agreement"
                                onClick={() => runAmendment(a)}
                                className="rounded-lg p-2 font-bold text-blue-600 hover:bg-blue-50"
                              >
                                A
                              </button>
                              <button
                                type="button"
                                title="Renew agreement"
                                onClick={() => runRenewal(a)}
                                className="rounded-lg p-2 font-bold text-violet-600 hover:bg-violet-50"
                              >
                                R
                              </button>
                              <button
                                type="button"
                                title="Cancel agreement"
                                onClick={async () => {
                                  await transitionAgreement(a.id, "CANCELLED");
                                  await refreshAgreementList();
                                }}
                                className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Scheduler Execution History (M5.6 / M5.7) */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B1F40]">
              Scheduler Execution History
            </h3>
            <span className="text-[11px] text-slate-400">Recent automated &amp; manual billing runs</span>
          </div>
          {jobs.length === 0 ? (
            <p className="text-xs text-slate-400">No scheduler runs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-[11px] text-slate-400 border-b border-slate-100">
                    <th className="py-1.5 pr-3">Job Type</th>
                    <th className="py-1.5 pr-3">Status</th>
                    <th className="py-1.5 pr-3">Processed</th>
                    <th className="py-1.5 pr-3">Started</th>
                    <th className="py-1.5 pr-3">Error / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-1.5 pr-3 font-mono font-semibold text-slate-700">{j.job_type}</td>
                      <td className="py-1.5 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            j.status === "FAILED"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {j.status}
                        </span>
                      </td>
                      <td className="py-1.5 pr-3 font-mono">{j.processed_count ?? 0}</td>
                      <td className="py-1.5 pr-3 font-mono text-slate-500">{j.started_at.slice(0, 19).replace("T", " ")}</td>
                      <td className="py-1.5 pr-3 text-rose-600">{j.error_message || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Flexible Multi-Component Create Agreement Modal */}
        {open && (
          <div
            className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-agreement-title"
          >
            <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="mb-1 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    <FileSignature size={13} /> Commercial control
                  </div>
                  <h2 id="new-agreement-title" className="text-xl font-black text-slate-900">
                    Create Commercial Agreement
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Add any number of independent recurring, one-time, or milestone charge components.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                >
                  ×
                </button>
              </div>

              <section className="grid gap-3 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Live agreement schedule summary">
                <div className="xl:col-span-1"><div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Document status</div><div className="mt-1 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">DRAFT · NOT EXECUTED</div></div>
                {(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"] as Frequency[]).map((frequency) => {
                  const total = components.filter((component) => component.frequency === frequency).reduce((sum, component) => sum + component.amountRupees * component.quantity, 0);
                  return <div key={`summary-${frequency}`} className="rounded-xl border border-slate-100 bg-white px-3 py-2"><div className="text-[10px] font-semibold text-slate-500">{frequency.replace("_", " ")}</div><div className="mt-1 font-bold text-slate-900">₹{total.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</div></div>;
                })}
              </section>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Customer *
                  <select
                    value={form.customerId}
                    onChange={(e) => setForm({ ...form, customerId: e.target.value, projectId: "" })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs bg-white"
                  >
                    <option value="">Select customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} · {c.code}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Linked Project (for Milestone Billing)
                  <select
                    value={form.projectId}
                    onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs bg-white"
                  >
                    <option value="">No project link</option>
                    {customerProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Agreement Name *
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Website implementation + maintenance"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Arrangement
                  <select
                    value={form.arrangementType}
                    onChange={(e) =>
                      setForm({ ...form, arrangementType: e.target.value as AgreementInput["arrangementType"] })
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs bg-white"
                  >
                    <option value="ONE_TIME">One-time</option>
                    <option value="RETAINER">Retainer</option>
                    <option value="SAAS">SaaS</option>
                    <option value="HOSTING">Hosting</option>
                    <option value="DOMAIN">Domain</option>
                    <option value="MAINTENANCE">Maintenance</option>
                    <option value="HYBRID">Hybrid</option>
                    <option value="CUSTOM">Custom</option>
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Agreement Owner
                  <select
                    value={form.responsibleWorkerId}
                    onChange={(e) => setForm({ ...form, responsibleWorkerId: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs bg-white"
                  >
                    <option value="">Select active worker</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.designation})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  Start Date
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                </label>

                <label className="text-xs font-semibold text-slate-700">
                  End Date (Optional)
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                </label>
              </div>

              {/* Dynamic Charge Components */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Charge Components ({components.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addComponent}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#124BFF] hover:bg-blue-100"
                  >
                    <Plus size={13} /> Add Component
                  </button>
                </div>

                {components.map((comp, idx) => (
                  <div
                    key={comp.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Component #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveComponent(idx, -1)}
                          className="p-1 text-slate-500 hover:text-slate-800"
                          title="Move up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveComponent(idx, 1)}
                          className="p-1 text-slate-500 hover:text-slate-800"
                          title="Move down"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeComponent(comp.id)}
                          disabled={components.length === 1}
                          className="p-1 text-rose-500 hover:text-rose-700 disabled:opacity-30"
                          title="Remove component"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <label className="text-xs font-semibold text-slate-700">Service / Deliverable
                      <select
                        value={comp.serviceId || ""}
                        onChange={(e) => {
                          const srv = services.find((s) => s.id === e.target.value);
                          updateComponent(comp.id, {
                            serviceId: e.target.value || undefined,
                            description: srv ? srv.name : comp.description,
                            amountRupees: srv ? srv.defaultPricePaise / 100 : comp.amountRupees,
                            frequency: srv ? srv.defaultTimeline : comp.frequency,
                          });
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5"
                      >
                        <option value="">Custom / Select Service</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (₹{s.defaultPricePaise / 100})
                          </option>
                        ))}
                      </select></label>

                      <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Service description
                      <input
                        value={comp.description}
                        onChange={(e) => updateComponent(comp.id, { description: e.target.value })}
                        placeholder="Charge description *"
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 sm:col-span-2"
                      /></label>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-4">
                      <label className="text-xs font-semibold text-slate-700">Unit rate (₹)
                      <NumericInput
                        min={0}
                        value={comp.amountRupees}
                        onValueChange={(amountRupees) => updateComponent(comp.id, { amountRupees })}
                        placeholder="Amount (₹)"
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5"
                      /></label>
                      <label className="text-xs font-semibold text-slate-700">Quantity
                      <NumericInput
                        integerOnly
                        min={1}
                        value={comp.quantity}
                        onValueChange={(quantity) => updateComponent(comp.id, { quantity })}
                        placeholder="Qty"
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5"
                      /></label>
                      <label className="text-xs font-semibold text-slate-700">Billing frequency
                      <select
                        value={comp.frequency}
                        onChange={(e) => updateComponent(comp.id, { frequency: e.target.value as Frequency })}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5"
                      >
                        <option value="ONE_TIME">One-time</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                        <option value="YEARLY">Yearly</option>
                      </select></label>
                      <label className="text-xs font-semibold text-slate-700">Billing trigger
                      <select
                        value={comp.billingTrigger}
                        onChange={(e) => updateComponent(comp.id, { billingTrigger: e.target.value as Trigger })}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5"
                      >
                        <option value="SCHEDULED">Scheduled Date</option>
                        <option value="MILESTONE">Project Milestone</option>
                        <option value="MANUAL">Manual</option>
                      </select></label>
                    </div>

                    {comp.billingTrigger === "MILESTONE" && (
                      <label className="text-xs font-semibold text-slate-700">Linked milestone
                      <select
                        value={comp.milestoneId || ""}
                        onChange={(e) => updateComponent(comp.id, { milestoneId: e.target.value })}
                        className="h-9 w-full rounded-lg border border-blue-200 bg-blue-50/40 px-2.5"
                      >
                        <option value="">Select linked project milestone *</option>
                        {selectedProjectMilestones.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title} (Target: {m.targetDate} · {m.status})
                          </option>
                        ))}
                      </select></label>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-700">Component start date
                        <input type="date" required value={comp.startDate} onChange={(e) => updateComponent(comp.id, { startDate: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5" />
                      </label>
                      {comp.frequency !== "ONE_TIME" && <label className="text-xs font-semibold text-slate-700">Component end date (optional)
                        <input type="date" min={comp.startDate} value={comp.endDate || ""} onChange={(e) => updateComponent(comp.id, { endDate: e.target.value || undefined })} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5" />
                      </label>}
                      {comp.billingTrigger === "SCHEDULED" && <label className="text-xs font-semibold text-slate-700">First billing date
                        <input type="date" required min={comp.startDate} value={comp.firstBillingDate} onChange={(e) => updateComponent(comp.id, { firstBillingDate: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5" />
                      </label>}
                      <label className="text-xs font-semibold text-slate-700">Payment due (days after bill)
                        <NumericInput integerOnly min={0} max={365} value={comp.dueTermsDays} onValueChange={(dueTermsDays) => updateComponent(comp.id, { dueTermsDays })} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5" />
                      </label>
                    </div>
                    <div className="border-t border-slate-200 pt-2 font-semibold text-slate-700">
                      Component amount: ₹{(comp.amountRupees * comp.quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </div>
                  </div>
                ))}
                <div className="grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"] as Frequency[]).map((frequency) => {
                    const total = components.filter((component) => component.frequency === frequency).reduce((sum, component) => sum + component.amountRupees * component.quantity, 0);
                    return <div key={frequency} className="rounded-lg bg-slate-50 px-3 py-2 text-xs"><div className="text-slate-500">{frequency.replace("_", " ")} charges</div><div className="mt-1 font-bold text-slate-900">₹{total.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</div></div>;
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={
                    busy ||
                    !form.customerId ||
                    !form.name ||
                    components.some((c) => !c.description.trim() || c.amountRupees <= 0)
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#124BFF] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Plus size={14} /> Save Draft Agreement
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Agreement Owner Reassignment Modal */}
        {ownerModalAgreement && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-[#0B1F40]">
                  Reassign Owner — {ownerModalAgreement.agreementCode}
                </h3>
                <button
                  type="button"
                  onClick={() => setOwnerModalAgreement(null)}
                  className="text-slate-400"
                >
                  ×
                </button>
              </div>
              <form onSubmit={submitOwnerReassign} className="space-y-3 text-xs">
                <select
                  required
                  value={newOwnerId}
                  onChange={(e) => setNewOwnerId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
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
                  placeholder="Reason for commercial ownership transfer"
                  value={ownerReason}
                  onChange={(e) => setOwnerReason(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnerModalAgreement(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !newOwnerId}
                    className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                  >
                    {busy ? "Transferring..." : "Transfer Owner"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminModulePage>
  );
}
