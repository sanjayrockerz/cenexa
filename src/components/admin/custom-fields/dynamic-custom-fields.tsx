"use client";

import { useEffect, useState } from "react";
import {
  CustomFieldDefinition,
  CustomFieldModule,
  getCustomFieldDefinitions,
  getCustomFieldValues,
} from "@/lib/data/custom-fields";

export function DynamicCustomFields({
  targetModule,
  entityId,
  values,
  onChange,
}: {
  targetModule: CustomFieldModule;
  entityId?: string;
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const [defs, setDefs] = useState<CustomFieldDefinition[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await getCustomFieldDefinitions(targetModule, true);
        if (!active) return;
        setDefs(list);
        if (entityId) {
          const existing = await getCustomFieldValues(targetModule, entityId);
          if (active && Object.keys(existing).length > 0) {
            onChange({ ...existing, ...values });
          }
        }
      } catch {
        // Non-blocking if no definitions
      }
    })();
    return () => {
      active = false;
    };
  }, [targetModule, entityId]);

  if (defs.length === 0) return null;

  return (
    <div className="pt-3 border-t border-slate-100 space-y-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Custom Fields ({targetModule})
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {defs.map((d) => {
          const val = values[d.id] || "";
          const setVal = (v: string) => onChange({ ...values, [d.id]: v });
          return (
            <div key={d.id}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {d.label} {d.isRequired && <span className="text-rose-500">*</span>}
              </label>
              {d.fieldType === "DROPDOWN" ? (
                <select
                  required={d.isRequired}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select {d.label}...</option>
                  {d.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : d.fieldType === "FILE" ? (
                <input
                  type="file"
                  required={d.isRequired && !val}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setVal(f.name);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <input
                  type={d.fieldType === "NUMBER" ? "number" : d.fieldType === "DATE" ? "date" : "text"}
                  required={d.isRequired}
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
