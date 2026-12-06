import React from "react";
import { Plus, Sparkles } from "lucide-react";

interface StatItem {
  label: string;
  value: string;
  change?: string;
}

interface AdminModulePageProps {
  title: string;
  description: string;
  badge?: string;
  stats?: StatItem[];
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  children: React.ReactNode;
}

export function AdminModulePage({
  title,
  description,
  badge = "MODULE WORKSPACE",
  stats,
  primaryActionLabel = "Add Record",
  onPrimaryAction,
  children,
}: AdminModulePageProps) {
  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold text-[#124BFF] bg-[#EAF2FF] px-2 py-0.5 rounded-full uppercase tracking-wider">
              {badge}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B1F40] tracking-tight">
            {title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="h-9 px-4 bg-[#124BFF] hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus size={15} /> {primaryActionLabel}
          </button>
        </div>
      </div>

      {/* Metric Cards (if provided) */}
      {stats && stats.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((s) => (
            <div
              key={s.label}
              className="p-3.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs"
            >
              <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                {s.label}
              </span>
              <div className="text-lg font-extrabold text-[#0B1F40] tabular-nums mt-0.5">
                {s.value}
              </div>
              {s.change && (
                <span className="text-[10px] font-bold text-emerald-600">
                  {s.change}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Children Data Presentation */}
        <div className="p-4 sm:p-5">{children}</div>

        {/* Footer Notice */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#124BFF]" />
            <span>Workspace data is protected by authenticated server actions.</span>
          </div>
          <span>Persistent Supabase-backed operations</span>
        </div>
      </div>
    </div>
  );
}
