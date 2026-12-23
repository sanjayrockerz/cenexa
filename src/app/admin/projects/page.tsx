"use client";

import { useState, useEffect, useMemo, useTransition, useRef, useCallback } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { statusTone } from "@/components/admin/admin-status-badge";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { NumericInput } from "@/components/ui/numeric-input";
import { ProjectAgreementField, uploadProjectAgreement } from "@/components/admin/project-agreement-field";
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
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  MoreHorizontal,
  LoaderCircle,
} from "lucide-react";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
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
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [businessDivision, setBusinessDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [description, setDescription] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [serviceRateRupees, setServiceRateRupees] = useState(50000);
  const [serviceTimeline, setServiceTimeline] = useState<"ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY">("ONE_TIME");
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [expectedCompletionDate, setExpectedCompletionDate] = useState(
    new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const changeProjectStart = (value: string) => {
    setStartDate(value);
  };
  const changeProjectTarget = (value: string) => {
    setExpectedCompletionDate(value);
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
          setBusinessDivision(sList[0].businessDivision);
        }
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
    setAgreementFile(null);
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
          quantity: 1,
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
          if (agreementFile && res.project?.id) {
            try { await uploadProjectAgreement(res.project.id, agreementFile); }
            catch (uploadError) { setFormError(uploadError instanceof Error ? `Project created, but the agreement upload failed: ${uploadError.message}` : "Project created, but the agreement upload failed."); }
          }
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
        />

          <div className="overflow-x-auto rounded-[12px] border border-[#e0e5f0] bg-white shadow-[0_6px_16px_rgba(38,56,104,.035)]">
            <table className="w-full min-w-[980px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#e7ebf3] bg-[#f6f8fd] text-[12px] font-bold text-[#273453]">
                  <th className="px-4 py-3">Customer / Project</th>
                  <th className="px-3 py-3 text-right">Value</th>
                  <th className="px-3 py-3">Assigned to</th>
                  <th className="px-3 py-3">Start / End date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="space-y-3 py-12 text-center">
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
                        <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#e7f0ff] text-[#155dfc]"><FolderGit2 size={16} /></span><span><span className="block font-bold text-[#172243]">{p.customerName}</span><span className="block text-[11px] text-[#667594]">{p.code} ? {p.name}</span></span></div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#172243]">{formatPaise(p.agreedValuePaise)}</td>
                      <td className="px-3 py-3"><div className="flex items-center gap-2 text-[#273453]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#e7edff] text-[10px] font-bold text-[#155dfc]">{p.assignedWorkers[0]?.workerName?.slice(0, 1).toUpperCase() || "—"}</span>{p.assignedWorkers[0]?.workerName || "Unassigned"}</div></td>
                      <td className="px-3 py-3 text-[#526182]"><span className="block">{new Date(p.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span><span className="block text-[11px] text-slate-500">to {new Date(p.expectedCompletionDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span></td>
                      <td className="px-3 py-3">
                        <select
                          value={p.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleStatusChange(p.id, e.target.value as ProjectEntity["status"])}
                          aria-label={`Change status for ${p.name}`}
                          className="admin-status-badge cursor-pointer"
                          data-tone={statusTone(p.status)}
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
              <div className="admin-dialog__body space-y-4 text-sm">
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
                  <label className="block font-semibold text-slate-700 mb-1">Linked Client *</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="project-name" className="block font-semibold text-slate-700 mb-1">Project name *</label>
                  <input id="project-name" type="text" required placeholder="e.g. E-commerce website" value={projectName} onChange={(e) => setProjectName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20" />
                </div>

              </div>

              {/* This service reference preserves the division and billing relationship. */}
              <div className="space-y-2.5">
                <span className="font-semibold text-slate-700 text-xs block">Project financial allocation</span>
                <div className="grid grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-600 mb-1 text-xs">Billing service</label>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => handleServiceSelectChange(e.target.value)}
                      required
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
                    >
                      {availableServices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.businessDivision === "WEB_DEV" ? "Web" : "Mkt"})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 text-xs">Total project value (INR)</label>
                    <NumericInput
                      required
                      min={0}
                      value={serviceRateRupees}
                      onValueChange={setServiceRateRupees}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold tabular-nums text-[#0B1F40]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned developer</label>
                  <select
                    value={selectedWorkerId}
                    onChange={(e) => setSelectedWorkerId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
                  >
                    <option value="">Unassigned</option>
                    {availableWorkers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.designation})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start date *</label>
                  <input type="date" required value={startDate} onChange={(e) => changeProjectStart(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End date *</label>
                  <input
                    type="date"
                    required
                    min={startDate || undefined}
                    value={expectedCompletionDate}
                    onChange={(e) => changeProjectTarget(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
                  />
                </div>
              </div>

              <div className="admin-form-field">
                <label className="text-xs font-semibold text-slate-700">Agreement attachment</label>
                <ProjectAgreementField onFileChange={setAgreementFile} />
              </div>

              <div className="admin-form-field">
                <label className="block font-semibold text-slate-700 mb-1">Remarks *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Project requirements, notes or special instructions..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124BFF]/20"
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
