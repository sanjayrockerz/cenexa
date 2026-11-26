import React from "react";
import { ArrowUpRight, ArrowDownRight, AlertCircle } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  trend?: string;
  trendDirection?: "up" | "down";
  subtext?: string;
  subtextTone?: "default" | "danger" | "warning" | "success";
  icon?: React.ReactNode;
}

export function KpiCard({
  title,
  value,
  trend,
  trendDirection = "up",
  subtext,
  subtextTone = "default",
  icon,
}: KpiCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 tracking-tight">
          {title}
        </span>
        {icon && <div className="text-slate-400">{icon}</div>}
      </div>

      <div className="mt-3">
        <div className="text-2xl sm:text-3xl font-extrabold text-[#0B1F40] tracking-tight tabular-nums">
          {value}
        </div>

        <div className="mt-2 flex items-center gap-2">
          {trend && (
            <span
              className={`inline-flex items-center text-[11px] font-bold ${
                trendDirection === "up" ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {trendDirection === "up" ? (
                <ArrowUpRight size={13} className="mr-0.5" />
              ) : (
                <ArrowDownRight size={13} className="mr-0.5" />
              )}
              {trend}
            </span>
          )}

          {subtext && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                subtextTone === "danger"
                  ? "text-rose-600"
                  : subtextTone === "warning"
                  ? "text-amber-600"
                  : subtextTone === "success"
                  ? "text-emerald-600"
                  : "text-slate-400"
              }`}
            >
              {subtextTone === "danger" && <AlertCircle size={11} />}
              {subtext}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
