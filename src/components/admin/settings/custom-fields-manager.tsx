"use client";

import { useEffect, useState } from "react";
import { Plus, Layers, ToggleLeft, ToggleRight } from "lucide-react";
import {
  CustomFieldDefinition,
  CustomFieldModule,
  CustomFieldType,
  createCustomFieldDefinition,
  getCustomFieldDefinitions,
  toggleCustomFieldActive,
} from "@/lib/data/custom-fields";

export function CustomFieldsManager() {
  const [fields, setFields] = useState<CustomFieldDefinition[]>([]);
  const [targetModule, setTargetModule] = useState<CustomFieldModule>("BILLING");
  const [label, setLabel] = useState("");
  const [fieldType, setFieldType] = useState<CustomFieldType>("TEXT");
  const [isRequired, setIsRequired] = useState(false);
  const [optionsText, setOptionsText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      const list = await getCustomFieldDefinitions();
      setFields(list);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load custom fields.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await createCustomFieldDefinition({
        targetModule,
        label,
        fieldType,
        isRequired,
        options:
          fieldType === "DROPDOWN"
            ? optionsText.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
        sortOrder: fields.length,
      });
      setLabel("");
      setOptionsText("");
      setIsRequired(false);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to create custom field.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-[#0B1F40] flex items-center gap-2">
          <Layers size={16} className="text-[#124BFF]" />
          <span>Dynamic Custom Fields (Section 16)</span>
        </h3>
        <p className="text-xs text-slate-500">
          Add extra text, number, date, dropdown, or file fields to Billing, Customers, Workers, Expenses, and Leads.
        </p>
      </div>

      {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{err}</div>}

      <form onSubmit={handleCreate} className="grid md:grid-cols-6 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-100">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Module</label>
          <select value={targetModule} onChange={(e) => setTargetModule(e.target.value as CustomFieldModule)} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white">
            <option value="BILLING">Billing</option>
            <option value="CUSTOMER">Customers</option>
            <option value="WORKER">Workers</option>
            <option value="EXPENSE">Expenses</option>
            <option value="LEAD">Leads</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Field Label</label>
          <input value={label} onChange={(e) => setLabel(e.target.value)} required placeholder="e.g. PO Number" className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Type</label>
          <select value={fieldType} onChange={(e) => setFieldType(e.target.value as CustomFieldType)} className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white">
            <option value="TEXT">Text</option>
            <option value="NUMBER">Number</option>
            <option value="DATE">Date</option>
            <option value="DROPDOWN">Dropdown</option>
            <option value="FILE">File</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Options (comma)</label>
          <input value={optionsText} onChange={(e) => setOptionsText(e.target.value)} disabled={fieldType !== "DROPDOWN"} placeholder="Opt A, Opt B" className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white disabled:opacity-50" />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-700 py-2">
          <input type="checkbox" checked={isRequired} onChange={(e) => setIsRequired(e.target.checked)} />
          <span>Required</span>
        </label>
        <button type="submit" disabled={busy} className="px-3 py-2 rounded-lg bg-[#124BFF] text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-1 disabled:opacity-50">
          <Plus size={13} /> Add Field
        </button>
      </form>

      {fields.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Module</th>
                <th className="py-2 pr-3">Label</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Required</th>
                <th className="py-2 text-right">Active</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f) => (
                <tr key={f.id} className="border-b border-slate-50">
                  <td className="py-2 pr-3 font-mono font-bold text-[#124BFF]">{f.targetModule}</td>
                  <td className="py-2 pr-3 font-semibold">{f.label}</td>
                  <td className="py-2 pr-3">{f.fieldType}</td>
                  <td className="py-2 pr-3">{f.isRequired ? "Yes" : "Optional"}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleCustomFieldActive(f.id, !f.isActive);
                        await load();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold"
                    >
                      {f.isActive ? <ToggleRight size={18} className="text-emerald-600" /> : <ToggleLeft size={18} className="text-slate-400" />}
                      <span>{f.isActive ? "Active" : "Archived"}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
