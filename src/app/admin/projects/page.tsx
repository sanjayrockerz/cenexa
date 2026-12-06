"use client";

import { useState, useEffect, useMemo, useTransition, useRef } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { NumericInput } from "@/components/ui/numeric-input";
import { ProjectEntity, formatPaise, CustomerEntity, ServiceEntity, WorkerEntity } from "@/types/admin";
import {
  getProjects,
  createProject,
  updateProjectStatus,
  ProjectInput,
} from "@/lib/data/projects";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getWorkers } from "@/lib/data/workers";
import {
  FolderGit2,
  Search,
  Filter,
  Plus,
  LayoutGrid,
  List,
  CheckCircle2,
  Clock,
  AlertCircle,
  Eye,
  Calendar,
  X,
  Users,
  ChevronRight,
  TrendingUp,
} from "lucide-react";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [viewMode, setViewMode] = useState<"TABLE" | "KANBAN">("TABLE");
  const [query, setQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED">("ALL");

  // Selection Lookups for Modal
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [availableServices, setAvailableServices] = useState<ServiceEntity[]>([]);
  const [availableWorkers, setAvailableWorkers] = useState<WorkerEntity[]>([]);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const creationKey = useRef<string | null>(null);
  const creationInFlight = useRef(false);

  // Create Form State
  const [projectName, setProjectName] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [businessDivision, setBusinessDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [description, setDescription] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [serviceQuantity, setServiceQuantity] = useState(1);
  const [serviceRateRupees, setServiceRateRupees] = useState(50000);
  const [serviceTimeline, setServiceTimeline] = useState<"ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY">("ONE_TIME");
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [expectedCompletionDate, setExpectedCompletionDate] = useState(
    new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [durationDays, setDurationDays] = useState("60");
  const changeProjectStart = (value: string) => {
    setStartDate(value);
    const days = Number(durationDays);
    if (value && Number.isInteger(days) && days > 0) {
      const start = new Date(`${value}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() + days);
      setExpectedCompletionDate(start.toISOString().slice(0, 10));
    }
  };
  const changeProjectDuration = (value: string) => {
    setDurationDays(value);
    const days = Number(value);
    if (startDate && Number.isInteger(days) && days > 0) {
      const start = new Date(`${startDate}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() + days);
      setExpectedCompletionDate(start.toISOString().slice(0, 10));
    }
  };
  const changeProjectTarget = (value: string) => {
    setExpectedCompletionDate(value);
    if (!startDate || !value) return;
    const delta = (Date.parse(`${value}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000;
    setDurationDays(Number.isInteger(delta) && delta >= 0 ? String(delta) : "");
  };
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const fetchProjects = async () => {
    const list = await getProjects({
      query,
      division: divisionFilter,
      status: statusFilter,
    });
    setProjects(list);
  };

  useEffect(() => {
    fetchProjects();
  }, [query, divisionFilter, statusFilter]);

  useEffect(() => {
    async function loadLookups() {
      const [cRes, sList, wList] = await Promise.all([
        getCustomers({ status: "ACTIVE", limit: 50 }),
        getServices({ status: "ACTIVE" }),
        getWorkers({ status: "ACTIVE" }),
      ]);
      setCustomers(cRes.customers);
      setAvailableServices(sList);
      setAvailableWorkers(wList);

      const qCus =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("customerId")
          : null;
      if (qCus) {
        setSelectedCustomerId(qCus);
        setModalOpen(true);
      } else if (cRes.customers.length > 0) {
        setSelectedCustomerId(cRes.customers[0].id);
      }
      if (sList.length > 0) {
        setSelectedServiceId(sList[0].id);
        setServiceRateRupees(sList[0].defaultPricePaise / 100);
        setServiceTimeline(sList[0].defaultTimeline);
      }
      if (wList.length > 0) {
        setSelectedWorkerId(wList[0].id);
      }
    }
    loadLookups();
  }, []);

  const handleServiceSelectChange = (srvId: string) => {
    setSelectedServiceId(srvId);
    const found = availableServices.find((s) => s.id === srvId);
    if (found) {
      setServiceRateRupees(found.defaultPricePaise / 100);
      setServiceTimeline(found.defaultTimeline);
      setBusinessDivision(found.businessDivision);
    }
  };

  const openCreateModal = () => {
    setProjectName("");
    setDescription("");
    setFormError(null);
    setFormSuccess(null);
    creationKey.current = null;
    setModalOpen(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creationInFlight.current) return;
    setFormError(null);
    setFormSuccess(null);

    const srv = availableServices.find((s) => s.id === selectedServiceId);
    const wrk = availableWorkers.find((w) => w.id === selectedWorkerId);

    if (!srv) {
      setFormError("Please select a service deliverable.");
      return;
    }
    creationInFlight.current = true;

    const input: ProjectInput = {
      idempotencyKey: creationKey.current || (creationKey.current = crypto.randomUUID()),
      name: projectName,
      customerId: selectedCustomerId,
      businessDivision,
      description,
      services: [
        {
          serviceId: srv.id,
          serviceName: srv.name,
          agreedRateRupees: Number(serviceRateRupees),
          quantity: Number(serviceQuantity),
          billingTimeline: serviceTimeline,
        },
      ],
      assignedWorkers: wrk
        ? [{ workerId: wrk.id, workerName: wrk.fullName, role: "Lead" }]
        : [],
      projectManagerId: wrk ? wrk.id : undefined,
      startDate,
      expectedCompletionDate,
      status: "PLANNED",
      milestones: [
        { title: "Kickoff & Discovery", targetDate: startDate, status: "PENDING" },
        { title: "Delivery & Sign-off", targetDate: expectedCompletionDate, status: "PENDING" },
      ],
    };

    startTransition(async () => {
      try {
        const res = await createProject(input);
        if (!res.success) {
          setFormError(res.error || "Failed to create project.");
        } else {
          setFormSuccess("Project created successfully. It is now available in the project list.");
          await fetchProjects();
          setTimeout(() => setModalOpen(false), 700);
        }
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "Failed to create project.");
      } finally {
        creationInFlight.current = false;
      }
    });
  };

  const handleStatusChange = async (pId: string, newStatus: ProjectEntity["status"]) => {
    await updateProjectStatus(pId, newStatus);
    fetchProjects();
  };

  const stats = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.status === "IN_PROGRESS" || p.status === "PLANNED").length;
    const totalAgreed = projects.reduce((sum, p) => sum + p.agreedValuePaise, 0);
    return [
      { label: "Total Projects", value: String(total) },
      { label: "Active Pipeline", value: String(active) },
      { label: "Agreed Value", value: formatPaise(totalAgreed) },
      { label: "Revenues Recognized", value: "Phase 4 Gate" },
    ];
  }, [projects]);

  const kanbanColumns: Array<{ status: ProjectEntity["status"]; label: string; color: string }> = [
    { status: "PLANNED", label: "Planned", color: "bg-slate-100 text-slate-700" },
    { status: "IN_PROGRESS", label: "In Progress", color: "bg-blue-100 text-blue-800" },
    { status: "ON_HOLD", label: "On Hold", color: "bg-amber-100 text-amber-800" },
    { status: "COMPLETED", label: "Completed", color: "bg-emerald-100 text-emerald-800" },
  ];

  return (
    <AdminModulePage
      title="Agency Projects & Delivery Tracking"
      description="Manage contract deliverables, snapshot service rates, assigned engineers, and milestone handoffs."
      badge="WORKSPACE / PROJECTS"
      primaryActionLabel="New Project"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        {/* Toolbar: Search, Division Filter, View Mode Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search projects, client or code..."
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
                Combined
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
            <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`p-1.5 rounded flex items-center gap-1 font-semibold ${
                  viewMode === "TABLE" ? "bg-white text-[#124BFF] shadow-2xs" : "text-slate-500"
                }`}
                title="Table View"
              >
                <List size={14} /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("KANBAN")}
                className={`p-1.5 rounded flex items-center gap-1 font-semibold ${
                  viewMode === "KANBAN" ? "bg-white text-[#124BFF] shadow-2xs" : "text-slate-500"
                }`}
                title="Kanban Board View"
              >
                <LayoutGrid size={14} /> Kanban
              </button>
            </div>
          </div>
        </div>

        {/* View Mode 1: Table View */}
        {viewMode === "TABLE" && (
          <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-2xs">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                  <th className="py-2.5 px-3">Project Code</th>
                  <th className="py-2.5 px-3">Project &amp; Client</th>
                  <th className="py-2.5 px-3">Division</th>
                  <th className="py-2.5 px-3 text-right">Agreed Value</th>
                  <th className="py-2.5 px-3">Timeline</th>
                  <th className="py-2.5 px-3">Assigned Team</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center space-y-3">
                      <p className="text-slate-500">No projects found matching the active filters.</p>
                      <div>
                        <button
                          type="button"
                          onClick={() => setModalOpen(true)}
                          className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                        >
                          + Create First Project
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  projects.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => window.location.href = `/admin/projects/${p.id}`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{p.code}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 group-hover:text-[#124BFF] transition-colors">
                          {p.name}
                        </div>
                        <span className="text-[11px] text-slate-500">{p.customerName}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          p.businessDivision === "WEB_DEV"
                            ? "bg-blue-50 text-blue-700 border border-blue-100"
                            : "bg-purple-50 text-purple-700 border border-purple-100"
                        }`}>
                          {p.businessDivision === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-[#0B1F40] tabular-nums">
                        {formatPaise(p.agreedValuePaise)}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        <div>Target: {p.expectedCompletionDate}</div>
                        <div className="text-[10px] text-slate-400">Start: {p.startDate}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          {p.assignedWorkers.map((w) => (
                            <span key={w.workerId} className="text-[10px] font-medium bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                              {w.workerName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={p.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleStatusChange(p.id, e.target.value as ProjectEntity["status"])}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border focus:outline-none cursor-pointer ${
                            p.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : p.status === "IN_PROGRESS"
                              ? "bg-blue-50 text-[#124BFF] border-blue-200"
                              : p.status === "ON_HOLD"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <option value="PLANNED">PLANNED</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="ON_HOLD">ON HOLD</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={`/admin/projects/${p.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#124BFF] hover:underline"
                        >
                          View <ChevronRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* View Mode 2: Kanban Board View */}
        {viewMode === "KANBAN" && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
            {kanbanColumns.map((col) => {
              const colProjects = projects.filter((p) => p.status === col.status);
              return (
                <div key={col.status} className="bg-slate-100/70 rounded-xl p-3 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${col.color}`}>
                      {col.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{colProjects.length}</span>
                  </div>

                  <div className="space-y-2.5">
                    {colProjects.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400 bg-white/60 rounded-lg border border-dashed border-slate-200">
                        No projects in this stage
                      </div>
                    ) : (
                      colProjects.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => window.location.href = `/admin/projects/${p.id}`}
                          className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold text-[#124BFF]">{p.code}</span>
                            <span className="text-[10px] font-semibold text-slate-400">{p.expectedCompletionDate}</span>
                          </div>
                          <p className="font-bold text-xs text-slate-900 leading-snug">{p.name}</p>
                          <p className="text-[11px] text-slate-500 font-medium">{p.customerName}</p>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#0B1F40] tabular-nums">{formatPaise(p.agreedValuePaise)}</span>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {p.businessDivision === "WEB_DEV" ? "Web" : "Mkt"}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FolderGit2 size={18} className="text-[#124BFF]" />
                <h3 className="font-bold text-sm text-[#0B1F40]">Create New Client Project</h3>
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

            <form onSubmit={handleCreateProject} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ABC Tech Internal Portal"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Linked Client *</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Business Division *</label>
                  <select
                    value={businessDivision}
                    onChange={(e) => setBusinessDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    <option value="WEB_DEV">Web Development</option>
                    <option value="DIGITAL_MKT">Digital Marketing</option>
                  </select>
                </div>
              </div>

              {/* Service Assignment & Snapshot Rate */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <span className="font-bold text-slate-800 text-[11px] block uppercase tracking-wider">
                  Service Deliverable &amp; Agreed Rate Snapshot
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Select Rate Card Service</label>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => handleServiceSelectChange(e.target.value)}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs focus:outline-none"
                    >
                      {availableServices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.businessDivision === "WEB_DEV" ? "Web" : "Mkt"})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Agreed Rate (₹)</label>
                    <NumericInput
                      required
                      min={0}
                      value={serviceRateRupees}
                      onValueChange={setServiceRateRupees}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs font-bold tabular-nums text-[#0B1F40]"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span>Quantity: 1</span>
                  <span>Calculated Contract Value: <strong className="text-[#124BFF] font-bold">₹{Number(serviceRateRupees).toLocaleString("en-IN")}</strong></span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Assigned Worker</label>
                  <select
                    value={selectedWorkerId}
                    onChange={(e) => setSelectedWorkerId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    {availableWorkers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.designation})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Start Date *</label>
                  <input type="date" required value={startDate} onChange={(e) => changeProjectStart(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Duration (calendar days)</label>
                  <NumericInput integerOnly min={1} value={Number(durationDays) || 0} onValueChange={(value) => changeProjectDuration(String(value))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs" />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Target Completion Date</label>
                  <input
                    type="date"
                    required
                    value={expectedCompletionDate}
                    onChange={(e) => changeProjectTarget(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Scope Description</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Key milestones, tech components, and release expectations..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                />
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
                  {isPending ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
