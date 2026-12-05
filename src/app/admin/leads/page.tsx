"use client";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise, rupeesToPaise, LeadEntity, CustomerEntity, WorkerEntity } from "@/types/admin";
import { getLeads, createLead, updateLeadStage, updateLead, convertLeadToCustomer } from "@/lib/data/leads";
import { getWorkers } from "@/lib/data/workers";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import {
  Kanban,
  Table as TableIcon,
  Plus,
  UserCheck,
  CheckCircle2,
  Pencil,
  X,
} from "lucide-react";

export default function LeadsPage() {
  const [leads, setLeads] = useState<LeadEntity[]>([]);
  const [workers, setWorkers] = useState<WorkerEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [viewMode, setViewMode] = useState<"KANBAN" | "SHEET">("SHEET");
  const [convertedInfo, setConvertedInfo] = useState<{ leadCode: string; customer: CustomerEntity } | null>(null);

  // New Lead Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formSource, setFormSource] = useState("WEBSITE");
  const [formDivision, setFormDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [formStage, setFormStage] = useState<LeadEntity["stage"]>("NEW");
  const [formRupees, setFormRupees] = useState(50000);
  const [formFollowUp, setFormFollowUp] = useState("");
  const [formRemarks, setFormRemarks] = useState("");

  const stages: LeadEntity["stage"][] = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"];
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  // Edit Lead & Call Note Modal State
  const [editingLead, setEditingLead] = useState<LeadEntity | null>(null);
  const [editName, setEditName] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editSource, setEditSource] = useState("WEBSITE");
  const [editDivision, setEditDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [editStage, setEditStage] = useState<LeadEntity["stage"]>("NEW");
  const [editRupees, setEditRupees] = useState(0);
  const [editFollowUp, setEditFollowUp] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [editCallNote, setEditCallNote] = useState("");
  const [editCallLogType, setEditCallLogType] = useState<"CALL" | "MESSAGE" | "NOTE">("CALL");
  const [editAssignedWorkerId, setEditAssignedWorkerId] = useState("");
  const [editCustomFields, setEditCustomFields] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditLead = (lead: LeadEntity) => {
    setEditingLead(lead);
    setEditName(lead.name);
    setEditCompany(lead.company);
    setEditPhone(lead.phone);
    setEditEmail(lead.email || "");
    setEditSource(lead.source);
    setEditDivision(lead.businessDivision);
    setEditStage(lead.stage);
    setEditRupees(Math.round(lead.estimatedValuePaise / 100));
    setEditFollowUp(lead.nextFollowUpDate || "");
    setEditRemarks(lead.remarks || "");
    setEditCallNote("");
    setEditCallLogType("CALL");
    setEditAssignedWorkerId(lead.assignedWorkerId || "");
    setEditCustomFields({});
  };

  const handleSaveLeadEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateLead(editingLead.id, {
        name: editName,
        company: editCompany,
        phone: editPhone,
        email: editEmail,
        source: editSource,
        businessDivision: editDivision,
        stage: editStage,
        estimatedValuePaise: rupeesToPaise(editRupees),
        nextFollowUpDate: editFollowUp,
        remarks: editRemarks,
        callNote: editCallNote,
        callLogType: editCallLogType,
        assignedWorkerId: editAssignedWorkerId || null,
      });
      if (Object.keys(editCustomFields).length > 0) {
        await saveCustomFieldValues("LEAD", editingLead.id, editCustomFields);
      }
      setEditingLead(null);
      await fetchLeads();
    } finally {
      setSavingEdit(false);
    }
  };

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const [data, wrks] = await Promise.all([
        getLeads(division),
        getWorkers({ status: "ACTIVE" }).catch(() => []),
      ]);
      setLeads(data);
      setWorkers(wrks);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [division]);

  const handleStageChange = async (leadId: string, stage: LeadEntity["stage"]) => {
    await updateLeadStage(leadId, stage);
    fetchLeads();
  };

  const handleConvertToCustomer = async (lead: LeadEntity) => {
    const cus = await convertLeadToCustomer(lead.id);
    if (cus) {
      setConvertedInfo({ leadCode: lead.leadCode, customer: cus });
      fetchLeads();
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formCompany || !formPhone) return;

    const createdLead = await createLead({
      name: formName,
      company: formCompany,
      phone: formPhone,
      email: formEmail,
      source: formSource,
      businessDivision: formDivision,
      stage: formStage,
      estimatedValuePaise: rupeesToPaise(formRupees),
      nextFollowUpDate: formFollowUp || new Date(Date.now() + 86400000 * 2).toISOString().split("T")[0],
      remarks: formRemarks,
    });
    if (createdLead?.id && Object.keys(customFields).length > 0) {
      await saveCustomFieldValues("LEAD", createdLead.id, customFields);
    }

    setIsModalOpen(false);
    setFormName("");
    setFormCompany("");
    setFormPhone("");
    setFormEmail("");
    setFormRemarks("");
    fetchLeads();
  };

  // Metrics
  const activeDeals = leads.filter((l) => l.stage !== "WON" && l.stage !== "LOST");
  const totalPipelinePaise = leads
    .filter((l) => l.stage !== "LOST")
    .reduce((s, l) => s + l.estimatedValuePaise, 0);
  const wonDeals = leads.filter((l) => l.stage === "WON");
  const winRate = leads.length > 0 ? Math.round((wonDeals.length / leads.length) * 100) : 0;

  return (
    <AdminModulePage
      title="Leads &amp; CRM pipeline"
      description="Google Sheet-style lead sheet and conversion pipeline across Web Dev and Digital Marketing."
      badge="WORKSPACE / CRM"
      stats={[
        { label: "Active Deals", value: String(activeDeals.length), change: `${leads.length} total logged` },
        { label: "Pipeline Value", value: formatPaise(totalPipelinePaise) },
        { label: "Won Customers", value: String(wonDeals.length), change: `${winRate}% Win Rate` },
        { label: "Avg. Cycle", value: "14 days" },
      ]}
    >
      <div className="space-y-4">
        {/* Converted Success Banner */}
        {convertedInfo && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>
                Lead <strong>{convertedInfo.leadCode}</strong> successfully converted to Customer{" "}
                <strong>{convertedInfo.customer.code || convertedInfo.customer.customerCode}</strong> ({convertedInfo.customer.companyName}).
              </span>
            </div>
            <button
              onClick={() => setConvertedInfo(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Action and Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          {/* Division Filter */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(["COMBINED", "WEB_DEV", "DIGITAL_MKT"] as const).map((div) => (
              <button
                key={div}
                onClick={() => setDivision(div)}
                className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                  division === div
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {div === "COMBINED" ? "Combined" : div === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle: Kanban vs Google Sheet Table */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode("SHEET")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === "SHEET"
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon size={14} /> Sheet View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("KANBAN")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === "KANBAN"
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Kanban size={14} /> Kanban
              </button>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
            >
              <Plus size={14} /> New Lead
            </button>
          </div>
        </div>

        {/* Google Sheet Style Table View */}
        {viewMode === "SHEET" ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Lead Code</th>
                    <th className="py-2.5 px-3">Company &amp; Contact</th>
                    <th className="py-2.5 px-3">Division</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3 text-right">Est. Value</th>
                    <th className="py-2.5 px-3">Follow-up Date</th>
                    <th className="py-2.5 px-3">Stage</th>
                    <th className="py-2.5 px-3">Remarks</th>
                    <th className="py-2.5 px-3 text-right">Convert Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        Loading leads...
                      </td>
                    </tr>
                  ) : leads.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center space-y-3">
                        <p className="text-slate-500">No leads found for the selected division.</p>
                        <div>
                          <button
                            type="button"
                            onClick={() => setIsModalOpen(true)}
                            className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                          >
                            + Add First Lead
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    leads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-blue-700">{lead.leadCode}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{lead.company}</div>
                          <div className="text-[11px] text-slate-500">{lead.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{lead.phone}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              lead.businessDivision === "WEB_DEV"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-purple-50 text-purple-700 border border-purple-200"
                            }`}
                          >
                            {lead.businessDivision === "WEB_DEV" ? "Web Dev" : "Digital Mkt"}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                            {lead.source}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                          {formatPaise(lead.estimatedValuePaise)}
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-medium">
                          {lead.nextFollowUpDate || "—"}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={lead.stage}
                            onChange={(e) =>
                              handleStageChange(lead.id, e.target.value as LeadEntity["stage"])
                            }
                            className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${
                              lead.stage === "WON"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : lead.stage === "LOST"
                                ? "bg-red-50 text-red-700 border-red-200"
                                : lead.stage === "PROPOSAL"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            {stages.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 text-slate-500 max-w-xs truncate" title={lead.remarks}>
                          {lead.remarks || "—"}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditLead(lead)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[10px]"
                              title="Edit lead details or log call/follow-up note"
                            >
                              <Pencil size={11} /> Edit
                            </button>
                            {lead.stage === "WON" && lead.convertedCustomerId ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                                <CheckCircle2 size={12} /> Converted
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleConvertToCustomer(lead)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-[10px] shadow-2xs transition-colors"
                                title="Generate CUS code and add to Customer directory"
                              >
                                <UserCheck size={12} /> Convert to Customer
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Kanban Board View */
          <div className="grid grid-cols-1 md:grid-cols-6 gap-3 pt-1">
            {stages.map((stage) => {
              const stageLeads = leads.filter((l) => l.stage === stage);
              const totalVal = stageLeads.reduce((s, l) => s + l.estimatedValuePaise, 0);

              return (
                <div
                  key={stage}
                  className="bg-slate-50/70 rounded-xl p-3 border border-slate-200/70 flex flex-col min-h-[350px]"
                >
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
                    <span className="font-bold text-xs text-[#0B1F40] tracking-tight">{stage}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
                      {stageLeads.length}
                    </span>
                  </div>

                  <div className="space-y-2 flex-1">
                    {stageLeads.length === 0 ? (
                      <div className="text-center py-8 text-[11px] text-slate-400 italic">
                        No leads in {stage.toLowerCase()}
                      </div>
                    ) : (
                      stageLeads.map((lead) => (
                        <div
                          key={lead.id}
                          className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs hover:border-[#124BFF] transition-all group space-y-2"
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="font-bold text-xs text-[#0B1F40] group-hover:text-[#124BFF] transition-colors">
                                {lead.company}
                              </div>
                              <div className="text-[11px] text-slate-500">{lead.name}</div>
                            </div>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#124BFF]">
                              {lead.businessDivision === "WEB_DEV" ? "Web" : "Mkt"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="font-extrabold text-slate-800 text-xs tabular-nums">
                              {formatPaise(lead.estimatedValuePaise)}
                            </span>
                            <span className="text-[10px] text-slate-400">{lead.nextFollowUpDate}</span>
                          </div>

                          <div className="flex items-center gap-1 mt-1">
                            <button
                              type="button"
                              onClick={() => openEditLead(lead)}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold inline-flex items-center gap-1"
                            >
                              <Pencil size={10} /> Edit
                            </button>
                            {stage !== "WON" && (
                              <button
                                type="button"
                                onClick={() => handleConvertToCustomer(lead)}
                                className="flex-1 py-1 rounded bg-slate-100 hover:bg-[#124BFF] hover:text-white text-slate-700 text-[10px] font-bold transition-colors flex items-center justify-center gap-1"
                              >
                                <UserCheck size={11} /> Convert
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200 mt-2 text-[10px] font-semibold text-slate-500 flex justify-between">
                    <span>Total:</span>
                    <span className="font-bold text-slate-800 tabular-nums">{formatPaise(totalVal)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* New Lead Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Create New Sales Lead</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Contact Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Ramesh Iyer"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Company / Brand *</label>
                  <input
                    type="text"
                    required
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    placeholder="e.g. Blossom organics"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="contact@brand.com"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Division</label>
                  <select
                    value={formDivision}
                    onChange={(e) => setFormDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Lead Source</label>
                  <select
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="WEBSITE">Website Form</option>
                    <option value="GOOGLE_ADS">Google Ads</option>
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="REFERRAL">Referral</option>
                    <option value="DIRECT">Direct Call</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Initial Stage</label>
                  <select
                    value={formStage}
                    onChange={(e) => setFormStage(e.target.value as LeadEntity["stage"])}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {stages.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Est. Deal Value (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={formRupees}
                    onChange={(e) => setFormRupees(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Next Follow-up</label>
                  <input
                    type="date"
                    value={formFollowUp}
                    onChange={(e) => setFormFollowUp(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Notes / Scope Remarks</label>
                <textarea
                  rows={2}
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="e.g. Interested in custom store + Meta conversion ads"
                  className="w-full rounded-lg border border-slate-200 p-2.5"
                />
              </div>

              <DynamicCustomFields
                targetModule="LEAD"
                values={customFields}
                onChange={setCustomFields}
              />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs"
                >
                  Save Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Lead & Call Note Modal */}
      {editingLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">
                Edit Lead • {editingLead.leadCode}
              </h3>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveLeadEdit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Contact Name *</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Company *</label>
                  <input
                    type="text"
                    required
                    value={editCompany}
                    onChange={(e) => setEditCompany(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Division</label>
                  <select
                    value={editDivision}
                    onChange={(e) => setEditDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="WEB_DEV">Web Dev</option>
                    <option value="DIGITAL_MKT">Digital Mkt</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Stage</label>
                  <select
                    value={editStage}
                    onChange={(e) => setEditStage(e.target.value as LeadEntity["stage"])}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {stages.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Source</label>
                  <input
                    type="text"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Est. Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editRupees}
                    onChange={(e) => setEditRupees(Number(e.target.value || 0))}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Next Follow-up</label>
                  <input
                    type="date"
                    value={editFollowUp}
                    onChange={(e) => setEditFollowUp(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Assigned Worker</label>
                  <select
                    value={editAssignedWorkerId}
                    onChange={(e) => setEditAssignedWorkerId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="">Unassigned</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName} ({w.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Activity Type</label>
                  <select
                    value={editCallLogType}
                    onChange={(e) => setEditCallLogType(e.target.value as "CALL" | "MESSAGE" | "NOTE")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="CALL">Call Log</option>
                    <option value="MESSAGE">Message Log</option>
                    <option value="NOTE">Internal Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Log Entry (Timestamped)</label>
                  <input
                    type="text"
                    value={editCallNote}
                    onChange={(e) => setEditCallNote(e.target.value)}
                    placeholder="e.g. Sent proposal on WhatsApp"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Scope / Remarks History</label>
                <textarea
                  rows={2}
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-2.5"
                />
              </div>
              <DynamicCustomFields
                targetModule="LEAD"
                entityId={editingLead.id}
                values={editCustomFields}
                onChange={setEditCustomFields}
              />
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
