"use client";

import { useState, useEffect, useMemo, useTransition, useRef, useCallback } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { NumericInput } from "@/components/ui/numeric-input";
import { ProjectEntity, formatPaise, CustomerEntity, ServiceEntity, WorkerEntity } from "@/types/admin";
import {
  getProjects,
  getProjectsForExport,
  createProject,
  updateProjectStatus,
  ProjectInput,
} from "@/lib/data/projects";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getWorkers } from "@/lib/data/workers";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import {
  FolderGit2,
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
  MoreHorizontal,
  CalendarDays,
  UserRound,
  LoaderCircle,
} from "lucide-react";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"TABLE" | "KANBAN">("TABLE");
  const [query, setQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED">("ALL");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Selection Lookups for Modal
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [availableServices, setAvailableServices] = useState<ServiceEntity[]>([]);
  const [availableWorkers, setAvailableWorkers] = useState<WorkerEntity[]>([]);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [lookupsLoaded, setLookupsLoaded] = useState(false);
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

  const dateRange = useMemo(() => { try { return normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }); } catch { return {}; } }, [datePreset, dateFrom, dateTo]);
  const fetchProjects = useCallback(async () => {
    setProjectsLoading(true);
    setStatusError(null);
    try {
      const list = await getProjects({
        query,
        division: divisionFilter,
        status: statusFilter,
        dateFrom: dateRange.from,
        dateTo: dateRange.to,
        includeDetails: false,
      });
      setProjects(list);
    } catch (error) {
      setProjects([]);
      setStatusError(error instanceof Error ? error.message : "Unable to load projects. Retry to fetch the latest records.");
    } finally {
      setProjectsLoading(false);
    }
  }, [dateRange, divisionFilter, query, statusFilter]);

  useAdminRefresh(fetchProjects);

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const customerId = new URLSearchParams(window.location.search).get("customerId");
    if (customerId) {
      setSelectedCustomerId(customerId);
      setModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!modalOpen || lookupsLoaded) return;
    let active = true;
    async function loadLookups() {
      try {
        const [cRes, sList, wList] = await Promise.all([
          getCustomers({ status: "ACTIVE", limit: 50 }),
          getServices({ status: "ACTIVE" }),
          getWorkers({ status: "ACTIVE" }),
        ]);
        if (!active) return;
        setCustomers(cRes.customers);
        setAvailableServices(sList);
        setAvailableWorkers(wList);
        if (!selectedCustomerId && cRes.customers.length > 0) setSelectedCustomerId(cRes.customers[0].id);
        if (sList.length > 0 && !selectedServiceId) {
          setSelectedServiceId(sList[0].id);
          setServiceRateRupees(sList[0].defaultPricePaise / 100);
          setServiceTimeline(sList[0].defaultTimeline);
        }
        if (wList.length > 0 && !selectedWorkerId) setSelectedWorkerId(wList[0].id);
        setLookupsLoaded(true);
      } catch (error) {
        if (active) setStatusError(error instanceof Error ? `Project form data unavailable: ${error.message}` : "Project form data could not be loaded.");
      }
    }
    void loadLookups();
    return () => { active = false; };
  }, [modalOpen, lookupsLoaded, selectedCustomerId, selectedServiceId, selectedWorkerId]);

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
    setStatusError(null);
    const result = await updateProjectStatus(pId, newStatus);
    if (!result.success) {
      setStatusError(result.error || "The project status could not be updated.");
      return;
    }
    fetchProjects();
  };

  const stats = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.status === "IN_PROGRESS").length;
    const completed = projects.filter((p) => p.status === "COMPLETED").length;
    const today = new Date().toISOString().slice(0, 10);
    const overdue = projects.filter((p) => p.status !== "COMPLETED" && p.status !== "CANCELLED" && p.expectedCompletionDate < today).length;
    return [
      { label: "Total Projects", value: projectsLoading || statusError ? "—" : String(total), description: "All registered projects", tone: "blue" as const, icon: <FolderGit2 size={22} /> },
      { label: "In Progress", value: projectsLoading || statusError ? "—" : String(active), description: "Currently being worked on", tone: "purple" as const, icon: <LoaderCircle size={22} /> },
      { label: "Completed", value: projectsLoading || statusError ? "—" : String(completed), description: "Successfully delivered", tone: "green" as const, icon: <CheckCircle2 size={22} /> },
      { label: "Overdue", value: projectsLoading || statusError ? "—" : String(overdue), description: "Past the delivery deadline", tone: "orange" as const, icon: <Clock size={22} /> },
    ];
  }, [projects, projectsLoading, statusError]);

  const kanbanColumns: Array<{ status: ProjectEntity["status"]; label: string; color: string }> = [
    { status: "PLANNED", label: "Planned", color: "bg-slate-100 text-slate-700" },
    { status: "IN_PROGRESS", label: "In Progress", color: "bg-blue-100 text-blue-800" },
    { status: "ON_HOLD", label: "On Hold", color: "bg-amber-100 text-amber-800" },
    { status: "COMPLETED", label: "Completed", color: "bg-emerald-100 text-emerald-800" },
  ];

  return (
    <AdminModulePage
      title="Projects"
      description="Manage your ongoing work and project deliveries."
      primaryActionLabel="New Project"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        {statusError && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{statusError}</div>}
        <AdminFilterToolbar
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="Search project, customer or assigned worker..."
          datePreset={datePreset} onDatePresetChange={setDatePreset} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={setDateFrom} onDateToChange={setDateTo}
          division={divisionFilter}
          onDivisionChange={setDivisionFilter}
          status={statusFilter}
          statuses={[{ value: "PLANNED", label: "Planned" }, { value: "IN_PROGRESS", label: "In progress" }, { value: "ON_HOLD", label: "On hold" }, { value: "COMPLETED", label: "Completed" }, { value: "CANCELLED", label: "Cancelled" }, { value: "ALL", label: "All statuses" }]}
          onStatusChange={(value) => setStatusFilter(value as typeof statusFilter)}
          onClear={() => { setQuery(""); setDivisionFilter("COMBINED"); setStatusFilter("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); }}
          onExport={async (format) => { try { const range = normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }); const matches = await getProjectsForExport({ query, division: divisionFilter, status: statusFilter, dateFrom: range.from, dateTo: range.to }); await downloadReport("cenexa-projects.csv", [["Project code", "Project", "Customer", "Division", "Services", "Assigned team", "Status", "Start date", "Target date", "Agreed value (₹)"], ...matches.map((project) => [project.code, project.name, project.customerName, project.division === "WEB_DEV" ? "Web Development" : "Digital Marketing", project.services, project.workers, project.status.replaceAll("_", " "), project.startDate, project.targetDate, project.agreedValuePaise / 100])], format); } catch (error) { setStatusError(error instanceof Error ? error.message : "Export failed."); } }}
        >
          <div className="flex items-center justify-end">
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
        </AdminFilterToolbar>

        {/* View Mode 1: Table View */}
        {viewMode === "TABLE" && (
          <div className="overflow-x-auto rounded-[12px] border border-[#e0e5f0] bg-white shadow-[0_6px_16px_rgba(38,56,104,.035)]">
            <table className="w-full min-w-[860px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#e7ebf3] bg-[#f6f8fd] text-[12px] font-bold text-[#273453]">
                  <th className="px-4 py-3">Project</th>
                  <th className="px-3 py-3">Assigned to</th>
                  <th className="px-3 py-3">Due date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="space-y-3 py-12 text-center">
                      <p role={statusError ? "alert" : projectsLoading ? "status" : undefined} className="text-[#526182]">{projectsLoading ? "Loading projects…" : statusError ? "Projects could not be loaded." : query || divisionFilter !== "COMBINED" || statusFilter !== "ALL" ? "No projects match your filters." : "No projects yet."}</p>
                      <div>
                        {!projectsLoading && <button
                          type="button"
                          onClick={() => statusError ? void fetchProjects() : (query || divisionFilter !== "COMBINED" || statusFilter !== "ALL") ? (setQuery(""), setDivisionFilter("COMBINED"), setStatusFilter("ALL")) : setModalOpen(true)}
                          className="rounded-[10px] bg-[#155dfc] px-4 py-2 text-xs font-bold text-white shadow-sm"
                        >
                          {statusError ? "Retry" : query || divisionFilter !== "COMBINED" || statusFilter !== "ALL" ? "Clear filters" : "+ New Project"}
                        </button>}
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
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#e7f0ff] text-[#155dfc]"><FolderGit2 size={16} /></span><span><span className="block font-bold text-[#172243]">{p.name}</span><span className="block text-[11px] text-[#667594]">{p.code} · {p.customerName}</span></span></div>
                      </td>
                      <td className="px-3 py-3"><div className="flex items-center gap-2 text-[#273453]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#e7edff] text-[10px] font-bold text-[#155dfc]">{p.assignedWorkers[0]?.workerName?.slice(0, 1).toUpperCase() || "—"}</span>{p.assignedWorkers[0]?.workerName || "Unassigned"}</div></td>
                      <td className="px-3 py-3 text-[#526182]"><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{new Date(p.expectedCompletionDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span></td>
                      <td className="px-3 py-3">
                        <select
                          value={p.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleStatusChange(p.id, e.target.value as ProjectEntity["status"])}
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold focus:outline-none ${
                            p.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : p.status === "IN_PROGRESS"
                              ? "bg-blue-50 text-[#124BFF] border-blue-200"
                              : p.status === "ON_HOLD"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <option value="PLANNED">Planned</option><option value="IN_PROGRESS">In Progress</option><option value="ON_HOLD">On Hold</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <Link href={`/admin/projects/${p.id}`} className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#dbe2f0] text-[#526182] transition hover:border-[#155dfc] hover:text-[#155dfc]" aria-label={`View ${p.name}`}><MoreHorizontal size={18} /></Link>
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
        <AdminDialog open onClose={() => { if (!isPending) setModalOpen(false); }} size="large" label="Create project">
            <div className="admin-dialog__header">
              <div className="flex items-center gap-2">
                <FolderGit2 size={18} className="text-[#124BFF]" />
                <h3 className="font-bold text-sm text-[#0B1F40]">Create New Client Project</h3>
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

            <form onSubmit={handleCreateProject} className="admin-dialog__form">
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
                  Service &amp; agreed rate
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-600 mb-0.5 text-[11px]">Select service</label>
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
                  <span>Agreed project value: <strong className="text-[#124BFF] font-bold">₹{Number(serviceRateRupees).toLocaleString("en-IN")}</strong></span>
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
                <div className="sm:col-span-2">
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
                  {isPending ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}
    </AdminModulePage>
  );
}
