"use client";

import { Download, Search, X } from "lucide-react";
import type { AdminDatePreset } from "@/lib/admin-controls/date-range";

export interface AdminFilterToolbarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  datePreset?: AdminDatePreset;
  onDatePresetChange?: (value: AdminDatePreset) => void;
  dateFrom?: string;
  dateTo?: string;
  onDateFromChange?: (value: string) => void;
  onDateToChange?: (value: string) => void;
  customers?: { id: string; code: string; name: string }[];
  customerId?: string;
  onCustomerChange?: (value: string) => void;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  onDivisionChange?: (value: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") => void;
  status?: string;
  statuses?: { value: string; label: string }[];
  onStatusChange?: (value: string) => void;
  paymentMethod?: string;
  paymentMethods?: { value: string; label: string }[];
  onPaymentMethodChange?: (value: string) => void;
  onClear?: () => void;
  onExport?: () => void;
  exportLabel?: string;
  children?: React.ReactNode;
}

const controlClass = "h-11 w-full rounded-[11px] border border-[#dbe2f0] bg-white px-3 text-[13px] font-medium text-[#263456] outline-none transition focus:border-[#155dfc] focus:ring-2 focus:ring-[#dce8ff]";

export function AdminFilterToolbar(props: AdminFilterToolbarProps) {
  const {
    search, onSearchChange, searchPlaceholder = "Search records…", datePreset, onDatePresetChange,
    dateFrom, dateTo, onDateFromChange, onDateToChange, customerId,
    division, onDivisionChange, status, statuses, onStatusChange, paymentMethod, paymentMethods,
    onPaymentMethodChange, onClear, onExport, exportLabel = "Export CSV", children,
  } = props;
  const hasFilters = Boolean(search || (datePreset && datePreset !== "ALL") || customerId || (division && division !== "COMBINED") || (status && status !== "ALL") || (paymentMethod && paymentMethod !== "ALL"));
  const showDateInputs = datePreset === "CUSTOM";

  return (
    <section aria-label="Table filters" className="rounded-[18px] border border-[#e0e5f0] bg-white p-4 shadow-[0_8px_22px_rgba(38,56,104,.04)] sm:p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
        {onSearchChange && <label className="relative md:col-span-2 xl:col-span-5">
          <span className="sr-only">Search records</span><Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search || ""} onChange={(event) => onSearchChange(event.target.value)} placeholder={searchPlaceholder} className={`${controlClass} pl-9 pr-9`} />
          {search && <button type="button" onClick={() => onSearchChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"><X size={14} /></button>}
        </label>}
        {onDatePresetChange && <label className="xl:col-span-2"><span className="sr-only">Date range</span><select className={controlClass} value={datePreset || "ALL"} onChange={(event) => onDatePresetChange(event.target.value as AdminDatePreset)}>
          <option value="ALL">All Time</option><option value="TODAY">Today</option><option value="THIS_WEEK">This Week</option><option value="THIS_MONTH">This Month</option><option value="CUSTOM">Custom Range</option>
        </select></label>}
        {/* Customer remains searchable through the universal search field. Customer-specific workspace scope is preserved by the page, not a competing toolbar control. */}
        {onDivisionChange && <label className="xl:col-span-2"><span className="sr-only">Business division</span><select className={controlClass} value={division || "COMBINED"} onChange={(event) => onDivisionChange(event.target.value as "COMBINED" | "WEB_DEV" | "DIGITAL_MKT")}>
          <option value="COMBINED">Combined</option><option value="WEB_DEV">Web Development</option><option value="DIGITAL_MKT">Digital Marketing</option>
        </select></label>}
        {statuses && onStatusChange && <label className="xl:col-span-2"><span className="sr-only">Status</span><select className={controlClass} value={status || "ALL"} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="ALL">All Statuses</option>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {paymentMethods && onPaymentMethodChange && <label className="xl:col-span-2"><span className="sr-only">Payment method</span><select className={controlClass} value={paymentMethod || "ALL"} onChange={(event) => onPaymentMethodChange(event.target.value)}>
          <option value="ALL">All Methods</option>{paymentMethods.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {showDateInputs && <div className="md:col-span-2 xl:col-span-4 grid grid-cols-2 gap-2"><label><span className="mb-1 block text-[11px] font-semibold text-[#526182]">From</span><input aria-label="From date" type="date" value={dateFrom || ""} onChange={(event) => onDateFromChange?.(event.target.value)} className={controlClass} /></label><label><span className="mb-1 block text-[11px] font-semibold text-[#526182]">To</span><input aria-label="To date" type="date" value={dateTo || ""} onChange={(event) => onDateToChange?.(event.target.value)} className={controlClass} /></label></div>}
        {children}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f6] pt-3">
        <button type="button" onClick={onClear} disabled={!hasFilters} className="h-9 rounded-[10px] px-3 text-[12px] font-semibold text-[#526182] transition hover:bg-[#f5f7fb] disabled:cursor-not-allowed disabled:opacity-45">Clear filters</button>
        {onExport && <button type="button" onClick={onExport} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#dbe2f0] px-4 text-[12px] font-bold text-[#263456] transition hover:border-[#155dfc] hover:bg-[#f5f8ff]"><Download size={15} />{exportLabel}</button>}
      </div>
    </section>
  );
}
