"use client";

import { useState, useEffect, useMemo, useTransition, useRef } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { NumericInput } from "@/components/ui/numeric-input";
import { ServiceEntity, formatPaise, paiseToRupees } from "@/types/admin";
import {
  getServices,
  createService,
  updateService,
  archiveService,
  restoreService,
  ServiceInput,
} from "@/lib/data/services";
import {
  Layers,
  Search,
  Edit2,
  Archive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [query, setQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "ARCHIVED" | "ALL">("ACTIVE");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceEntity | null>(null);
  const [isPending, startTransition] = useTransition();
  const createRequestKey = useRef<string | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [businessDivision, setBusinessDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [defaultPriceRupees, setDefaultPriceRupees] = useState(25000);
  const [defaultTimeline, setDefaultTimeline] = useState<"ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY">("ONE_TIME");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const fetchServices = async () => {
    const list = await getServices({
      query,
      division: divisionFilter,
      status: statusFilter,
    });
    setServices(list);
  };

  useEffect(() => {
    fetchServices();
  }, [query, divisionFilter, statusFilter]);

  const openCreateModal = () => {
    createRequestKey.current = null;
    setEditingService(null);
    setName("");
    setDescription("");
    setBusinessDivision(divisionFilter === "DIGITAL_MKT" ? "DIGITAL_MKT" : "WEB_DEV");
    setDefaultPriceRupees(divisionFilter === "DIGITAL_MKT" ? 45000 : 95000);
    setDefaultTimeline(divisionFilter === "DIGITAL_MKT" ? "MONTHLY" : "ONE_TIME");
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (s: ServiceEntity) => {
    setEditingService(s);
    setName(s.name);
    setDescription(s.description);
    setBusinessDivision(s.businessDivision);
    setDefaultPriceRupees(paiseToRupees(s.defaultPricePaise));
    setDefaultTimeline(s.defaultTimeline);
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const input: ServiceInput = {
      name,
      description,
      businessDivision,
      defaultPriceRupees: Number(defaultPriceRupees),
      defaultTimeline,
      status: editingService ? editingService.status : "ACTIVE",
      idempotencyKey: editingService ? undefined : createRequestKey.current || (createRequestKey.current = crypto.randomUUID()),
    };

    startTransition(async () => {
      if (editingService) {
        const res = await updateService(editingService.id, input);
        if (!res.success) {
          setFormError(res.error || "Failed to update service.");
        } else {
          setFormSuccess("Service updated successfully!");
          await fetchServices();
          setTimeout(() => setModalOpen(false), 600);
        }
      } else {
        const res = await createService(input);
        if (!res.success) {
          setFormError(res.error || "Failed to create service.");
        } else {
          setFormSuccess("Service created successfully!");
          createRequestKey.current = null;
          await fetchServices();
          setTimeout(() => setModalOpen(false), 600);
        }
      }
    });
  };

  const handleToggleArchive = async (s: ServiceEntity) => {
    if (s.status === "ACTIVE") {
      await archiveService(s.id);
    } else {
      await restoreService(s.id);
    }
    fetchServices();
  };

  const stats = useMemo(() => {
    const total = services.length;
    const webDev = services.filter((s) => s.businessDivision === "WEB_DEV").length;
    const digitalMkt = services.filter((s) => s.businessDivision === "DIGITAL_MKT").length;
    return [
      { label: "Total Rate Cards", value: String(total) },
      { label: "Web Dev Services", value: String(webDev) },
      { label: "Digital Mkt Services", value: String(digitalMkt) },
      { label: "Currency Base", value: "INR (Paise Std)" },
    ];
  }, [services]);

  return (
    <AdminModulePage
      title="Services & Rate Cards Catalog"
      description="Standardized agency service deliverables, default rate cards, and billing timeline options."
      badge="WORKSPACE / SERVICES"
      primaryActionLabel="Create Service"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        {/* Controls Toolbar: Search, Division Filter, Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search services or code..."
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
                All Divisions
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
              onChange={(e) => setStatusFilter(e.target.value as "ACTIVE" | "ARCHIVED" | "ALL")}
              className="h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ACTIVE">Active Only</option>
              <option value="ARCHIVED">Archived Only</option>
              <option value="ALL">All Statuses</option>
            </select>
          </div>
        </div>

        {/* Services Table */}
        <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100 bg-slate-50/50">
                <th className="py-2.5 px-3">Service Code</th>
                <th className="py-2.5 px-3">Service Deliverable</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3 text-right">Default Rate</th>
                <th className="py-2.5 px-3">Billing Timeline</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No services found matching the active filters.
                  </td>
                </tr>
              ) : (
                services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{s.code}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      <p className="text-[11px] text-slate-500 line-clamp-1 max-w-sm">{s.description}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.businessDivision === "WEB_DEV"
                          ? "bg-blue-50 text-blue-700 border border-blue-100"
                          : "bg-purple-50 text-purple-700 border border-purple-100"
                      }`}>
                        {s.businessDivision === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#0B1F40] tabular-nums">
                      {formatPaise(s.defaultPricePaise)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-slate-700 capitalize">
                          {s.defaultTimeline.replace("_", " ").toLowerCase()}
                        </span>
                        {s.alternativeTimelines && s.alternativeTimelines.length > 0 && (
                          <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.2 rounded" title="Additional timelines supported">
                            +{s.alternativeTimelines.length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="p-1 rounded text-slate-500 hover:text-[#124BFF] hover:bg-blue-50 transition-colors"
                          title="Edit Service"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArchive(s)}
                          className="p-1 rounded text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          title={s.status === "ACTIVE" ? "Archive Service" : "Restore Service"}
                        >
                          {s.status === "ACTIVE" ? <Archive size={13} /> : <RefreshCw size={13} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Service Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-[#124BFF]" />
                <h3 className="font-bold text-sm text-[#0B1F40]">
                  {editingService ? `Edit Service Rate Card (${editingService.code})` : "Create New Agency Service"}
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
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Service Deliverable Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Meta Performance Advertising"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Business Division</label>
                  <select
                    value={businessDivision}
                    onChange={(e) => setBusinessDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    <option value="WEB_DEV">Web Development</option>
                    <option value="DIGITAL_MKT">Digital Marketing</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default Billing Timeline</label>
                  <select
                    value={defaultTimeline}
                    onChange={(e) => setDefaultTimeline(e.target.value as "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY")}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none"
                  >
                    <option value="ONE_TIME">One-time Delivery</option>
                    <option value="MONTHLY">Monthly Retainer</option>
                    <option value="WEEKLY">Weekly Sprint</option>
                    <option value="YEARLY">Yearly Retainer / Hosting</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Price (INR / ₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                  <NumericInput
                    required
                    min={1}
                    value={defaultPriceRupees}
                    onValueChange={setDefaultPriceRupees}
                    className="w-full h-9 pl-7 pr-3 rounded-lg border border-slate-200 bg-white text-xs tabular-nums font-bold text-[#0B1F40] focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Stored as exact integer paise. Rate modifications do not alter existing project price snapshots.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description & Scope</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Outline key deliverables, tech stack, and milestone handoffs..."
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
                  {isPending ? "Saving..." : editingService ? "Save Changes" : "Create Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}

