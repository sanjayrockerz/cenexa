import React from "react";
import { Plus } from "lucide-react";

interface StatItem {
  label: string;
  value: string;
  change?: string;
  description?: string;
  tone?: "blue" | "purple" | "green" | "orange" | "red" | "neutral";
  icon?: React.ReactNode;
}

interface AdminModulePageProps {
  title: string;
  description: string;
  badge?: string;
  stats?: StatItem[];
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminModulePage({
  title,
  description,
  badge: _badge = "MODULE WORKSPACE",
  stats,
  primaryActionLabel = "Add Record",
  onPrimaryAction,
  headerActions,
  children,
}: AdminModulePageProps) {
  return (
    <div className="min-h-full space-y-4 bg-[#f7f8fc] px-3 py-4 text-[#101b3d] sm:px-5 sm:py-5 lg:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-[-0.045em] text-[#101b3d]">{title}</h1>
          <p className="mt-0.5 text-[12px] text-[#526182]">{description}</p>
        </div>
        {(onPrimaryAction || headerActions) && <div className="flex flex-wrap items-center gap-2 self-start">
          {headerActions}
          {onPrimaryAction && <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#155dfc] px-4 text-[13px] font-bold text-white shadow-[0_6px_14px_rgba(21,93,252,.18)] transition hover:bg-[#0f4bd4]"
          >
            <Plus size={16} strokeWidth={2.4} /> {primaryActionLabel}
          </button>}
        </div>}
      </div>

      {stats && stats.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className={`min-h-[104px] rounded-[12px] border p-4 shadow-[0_2px_8px_rgba(38,56,104,.035)] ${s.tone === "purple" ? "border-[#e4d8fb] bg-[#e9e0fc]" : s.tone === "green" ? "border-[#ccebd9] bg-[#dcf5e8]" : s.tone === "orange" ? "border-[#f4ddc9] bg-[#fce9d9]" : s.tone === "red" ? "border-[#f4d0d5] bg-[#fce2e5]" : s.tone === "neutral" ? "border-[#e2e8f0] bg-[#f1f5f9]" : "border-[#d3e0fb] bg-[#e0eaff]"}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="text-[13px] font-semibold leading-5 text-[#475569]">{s.label}</span>
                {s.icon ? <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] ${s.tone === "purple" ? "bg-white/70 text-[#713bd1]" : s.tone === "green" ? "bg-white/70 text-[#128347]" : s.tone === "orange" ? "bg-white/70 text-[#c84d09]" : s.tone === "red" ? "bg-white/70 text-[#c52026]" : s.tone === "neutral" ? "bg-white/70 text-[#475569]" : "bg-white/70 text-[#155dfc]"}`}>{s.icon}</span> : null}
              </div>
              <div className={`mt-1 text-[25px] font-bold leading-8 tracking-[-.035em] tabular-nums ${s.tone === "red" ? "text-[#b42318]" : "text-[#17233d]"}`}>{s.value}</div>
              {(s.description || s.change) && <p className="mt-0.5 truncate text-[11px] leading-4 text-[#526182]">{s.description || s.change}</p>}
            </div>
          ))}
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}
