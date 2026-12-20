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
  stats,
  primaryActionLabel = "Add Record",
  onPrimaryAction,
  headerActions,
  children,
}: AdminModulePageProps) {
  return (
    <div className="admin-module-page">
      <div className="admin-module-heading">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {(onPrimaryAction || headerActions) && <div className="flex flex-wrap items-center gap-2 self-start">
          {headerActions}
          {onPrimaryAction && <button
            type="button"
            onClick={onPrimaryAction}
            className="admin-action admin-action--primary"
          >
            <Plus size={16} strokeWidth={2.4} /> {primaryActionLabel}
          </button>}
        </div>}
      </div>

      {stats && stats.length > 0 && (
        <div className="admin-module-stats">
          {stats.map((s) => (
            <div key={s.label} className="admin-module-stat" data-tone={s.tone || "blue"}>
              <div className="flex items-start justify-between gap-3">
                <span className="admin-module-stat__label">{s.label}</span>
                {s.icon ? <span aria-hidden="true" className="admin-module-stat__icon">{s.icon}</span> : null}
              </div>
              <div className="admin-module-stat__value">{s.value}</div>
              {(s.description || s.change) && <p className="mt-1 text-[13px] text-slate-600">{s.description || s.change}</p>}
            </div>
          ))}
        </div>
      )}

      <div className="admin-module-content">{children}</div>
    </div>
  );
}
