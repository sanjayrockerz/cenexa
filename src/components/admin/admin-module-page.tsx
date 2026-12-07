import React from "react";
import { Plus } from "lucide-react";

interface StatItem {
  label: string;
  value: string;
  change?: string;
  description?: string;
  tone?: "blue" | "purple" | "green" | "orange";
  icon?: React.ReactNode;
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
  badge: _badge = "MODULE WORKSPACE",
  stats,
  primaryActionLabel = "Add Record",
  onPrimaryAction,
  children,
}: AdminModulePageProps) {
  return (
    <div className="min-h-full space-y-5 bg-[#f7f8fc] px-4 py-5 text-[#101b3d] sm:px-6 sm:py-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[30px] font-extrabold tracking-[-0.045em] text-[#101b3d]">{title}</h1>
          <p className="mt-0.5 text-[14px] text-[#526182]">{description}</p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex h-11 items-center gap-2 rounded-[13px] bg-[#155dfc] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(21,93,252,.22)] transition hover:bg-[#0f4bd4]"
          >
            <Plus size={18} strokeWidth={2.4} /> {primaryActionLabel}
          </button>
        </div>
      </div>

      {stats && stats.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className={`relative min-h-[136px] overflow-hidden rounded-[17px] border p-5 shadow-[0_7px_20px_rgba(38,56,104,.05)] ${s.tone === "purple" ? "border-[#eadfff] bg-gradient-to-br from-[#fbf7ff] to-[#eee5ff]" : s.tone === "green" ? "border-[#d7f2e2] bg-gradient-to-br from-[#f4fff8] to-[#d9f7e7]" : s.tone === "orange" ? "border-[#f6dfca] bg-gradient-to-br from-[#fffaf6] to-[#ffe8d8]" : "border-[#dce8ff] bg-gradient-to-br from-[#f4f8ff] to-[#dce9ff]"}`}>
              <div className={`absolute -bottom-7 -right-4 h-20 w-44 rounded-[50%] border-t-[14px] opacity-60 ${s.tone === "purple" ? "border-[#d9c9ff]" : s.tone === "green" ? "border-[#b4efd0]" : s.tone === "orange" ? "border-[#ffd2b5]" : "border-[#bfd5ff]"}`} />
              <div className="relative z-10 flex items-start justify-between">
                <div className={`grid h-11 w-11 place-items-center rounded-full ${s.tone === "purple" ? "bg-[#eadcff] text-[#7a43db]" : s.tone === "green" ? "bg-[#cdf5dc] text-[#0e9f55]" : s.tone === "orange" ? "bg-[#ffe0c4] text-[#f47716]" : "bg-[#d7e7ff] text-[#155dfc]"}`}>{s.icon}</div>
              </div>
              <p className="relative z-10 mt-3 text-[14px] font-bold text-[#202b4c]">{s.label}</p>
              <div className="relative z-10 mt-0.5 text-[32px] font-extrabold tracking-[-.055em] text-[#101b3d] tabular-nums">{s.value}</div>
              <p className="relative z-10 mt-0.5 max-w-[190px] text-[12px] leading-4 text-[#526182]">{s.description || s.change}</p>
            </div>
          ))}
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}
