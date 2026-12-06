"use client";

import { Download, Search, X } from "lucide-react";
import type { AdminDatePreset } from "@/lib/admin-controls/date-range";
import { CustomerSelector } from "@/components/admin/customer-selector";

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

const controlClass = "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

export function AdminFilterToolbar(props: AdminFilterToolbarProps) {
  const {
    search, onSearchChange, searchPlaceholder = "Search records…", datePreset, onDatePresetChange,
    dateFrom, dateTo, onDateFromChange, onDateToChange, customers, customerId, onCustomerChange,
    division, onDivisionChange, status, statuses, onStatusChange, paymentMethod, paymentMethods,
    onPaymentMethodChange, onClear, onExport, exportLabel = "Export CSV", children,
  } = props;
  const hasFilters = Boolean(search || (datePreset && datePreset !== "ALL") || customerId || (division && division !== "COMBINED") || (status && status !== "ALL") || (paymentMethod && paymentMethod !== "ALL"));
  const showDateInputs = datePreset === "CUSTOM";

  return (
    <section aria-label="Table filters" className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {onSearchChange && <label className="relative sm:col-span-2 xl:col-span-2">
          <span className="sr-only">Search records</span><Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search || ""} onChange={(event) => onSearchChange(event.target.value)} placeholder={searchPlaceholder} className={`${controlClass} pl-9 pr-9`} />
          {search && <button type="button" onClick={() => onSearchChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"><X size={14} /></button>}
        </label>}
        {onDatePresetChange && <label><span className="sr-only">Date range</span><select className={controlClass} value={datePreset || "ALL"} onChange={(event) => onDatePresetChange(event.target.value as AdminDatePreset)}>
          <option value="ALL">All Time</option><option value="TODAY">Today</option><option value="THIS_WEEK">This Week</option><option value="THIS_MONTH">This Month</option><option value="CUSTOM">Custom Range</option>
        </select></label>}
        {onCustomerChange && <CustomerSelector value={customerId || ""} onChange={onCustomerChange} initialCustomers={customers} />}
        {onDivisionChange && <label><span className="sr-only">Business division</span><select className={controlClass} value={division || "COMBINED"} onChange={(event) => onDivisionChange(event.target.value as "COMBINED" | "WEB_DEV" | "DIGITAL_MKT")}>
          <option value="COMBINED">Combined</option><option value="WEB_DEV">Web Development</option><option value="DIGITAL_MKT">Digital Marketing</option>
        </select></label>}
        {statuses && onStatusChange && <label><span className="sr-only">Status</span><select className={controlClass} value={status || "ALL"} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="ALL">All Statuses</option>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {paymentMethods && onPaymentMethodChange && <label><span className="sr-only">Payment method</span><select className={controlClass} value={paymentMethod || "ALL"} onChange={(event) => onPaymentMethodChange(event.target.value)}>
          <option value="ALL">All Methods</option>{paymentMethods.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {showDateInputs && <div className="sm:col-span-2 grid grid-cols-2 gap-2"><label><span className="block mb-1 text-[11px] font-medium text-slate-500">From</span><input aria-label="From date" type="date" value={dateFrom || ""} onChange={(event) => onDateFromChange?.(event.target.value)} className={controlClass} /></label><label><span className="block mb-1 text-[11px] font-medium text-slate-500">To</span><input aria-label="To date" type="date" value={dateTo || ""} onChange={(event) => onDateToChange?.(event.target.value)} className={controlClass} /></label></div>}
        {children}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button type="button" onClick={onClear} disabled={!hasFilters} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed">Clear filters</button>
        {onExport && <button type="button" onClick={onExport} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"><Download size={14} />{exportLabel}</button>}
      </div>
    </section>
  );
}
