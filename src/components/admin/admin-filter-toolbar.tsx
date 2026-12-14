"use client";

import { ChevronDown, Download, Search, X } from "lucide-react";
import { useState } from "react";
import type { AdminDatePreset } from "@/lib/admin-controls/date-range";
import type { ReportFormat } from "@/lib/admin-controls/report-export";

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
  showCustomerFilter?: boolean;
  division?: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  onDivisionChange?: (value: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") => void;
  status?: string;
  statuses?: { value: string; label: string }[];
  statusLabel?: string;
  allStatusesLabel?: string;
  onStatusChange?: (value: string) => void;
  paymentMethod?: string;
  paymentMethods?: { value: string; label: string }[];
  onPaymentMethodChange?: (value: string) => void;
  onClear?: () => void;
  hasAdditionalFilters?: boolean;
  onExport?: (format: ReportFormat) => void;
  exportLabel?: string;
  children?: React.ReactNode;
}

const controlClass = "h-9 w-full rounded-[9px] border border-[#dbe2f0] bg-white px-3 text-[12px] font-medium text-[#263456] outline-none transition focus:border-[#155dfc] focus:ring-2 focus:ring-[#dce8ff]";

export function AdminFilterToolbar(props: AdminFilterToolbarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const {
    search, onSearchChange, searchPlaceholder = "Search records…", datePreset, onDatePresetChange,
    dateFrom, dateTo, onDateFromChange, onDateToChange, customers, customerId, onCustomerChange, showCustomerFilter,
    division, onDivisionChange, status, statuses, statusLabel = "Status", allStatusesLabel = "All Statuses", onStatusChange, paymentMethod, paymentMethods,
    onPaymentMethodChange, onClear, onExport, exportLabel = "Export", hasAdditionalFilters, children,
  } = props;
  const hasFilters = Boolean(hasAdditionalFilters || search || (datePreset && datePreset !== "ALL") || customerId || (division && division !== "COMBINED") || (status && status !== "ALL") || (paymentMethod && paymentMethod !== "ALL"));
  const showDateInputs = datePreset === "CUSTOM";
  const dateError = Boolean(showDateInputs && dateFrom && dateTo && dateFrom > dateTo);

  return (
    <section aria-label="Table filters" className="relative rounded-[12px] border border-[#e0e5f0] bg-white p-3 shadow-[0_2px_8px_rgba(38,56,104,.03)]">
      <div className="flex flex-wrap items-center gap-2">
        {onSearchChange && <label className="relative min-w-[220px] flex-[1_1_260px]">
          <span className="sr-only">Search records</span><Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search || ""} onChange={(event) => onSearchChange(event.target.value)} placeholder={searchPlaceholder} className={`${controlClass} pl-9 pr-9`} />
          {search && <button type="button" onClick={() => onSearchChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"><X size={14} /></button>}
        </label>}
        {onDatePresetChange && <label className="w-full sm:w-[150px]"><span className="sr-only">Date range</span><select className={controlClass} value={datePreset || "ALL"} onChange={(event) => onDatePresetChange(event.target.value as AdminDatePreset)}>
          <option value="ALL">All Time</option><option value="TODAY">Today</option><option value="THIS_WEEK">This Week</option><option value="THIS_MONTH">This Month</option><option value="THIS_QUARTER">This Quarter</option><option value="THIS_YEAR">This Year</option><option value="CUSTOM">Custom Range</option>
        </select></label>}
        {showCustomerFilter && customers && onCustomerChange && <label className="w-full sm:w-[180px]"><span className="sr-only">Customer</span><select className={controlClass} value={customerId || ""} onChange={(event) => onCustomerChange(event.target.value)}><option value="">All Customers</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.code ? `${customer.code} · ` : ""}{customer.name}</option>)}</select></label>}
        {onDivisionChange && <label className="w-full sm:w-[165px]"><span className="sr-only">Business division</span><select className={controlClass} value={division || "COMBINED"} onChange={(event) => onDivisionChange(event.target.value as "COMBINED" | "WEB_DEV" | "DIGITAL_MKT")}>
          <option value="COMBINED">Combined</option><option value="WEB_DEV">Web Development</option><option value="DIGITAL_MKT">Digital Marketing</option>
        </select></label>}
        {statuses && onStatusChange && <label className="w-full sm:w-[145px]"><span className="sr-only">{statusLabel}</span><select className={controlClass} value={status || "ALL"} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="ALL">{allStatusesLabel}</option>{statuses.filter((option) => option.value !== "ALL").map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {paymentMethods && onPaymentMethodChange && <label className="w-full sm:w-[155px]"><span className="sr-only">Payment method</span><select className={controlClass} value={paymentMethod || "ALL"} onChange={(event) => onPaymentMethodChange(event.target.value)}>
          <option value="ALL">All Methods</option>{paymentMethods.filter((option) => option.value !== "ALL").map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>}
        {showDateInputs && <div className="grid w-full grid-cols-2 gap-2 sm:w-auto"><label><span className="mb-1 block text-[11px] font-semibold text-[#526182]">From</span><input aria-label="From date" type="date" value={dateFrom || ""} onChange={(event) => onDateFromChange?.(event.target.value)} className={`${controlClass} w-full sm:w-[155px]`} /></label><label><span className="mb-1 block text-[11px] font-semibold text-[#526182]">To</span><input aria-label="To date" aria-invalid={dateError} type="date" value={dateTo || ""} onChange={(event) => onDateToChange?.(event.target.value)} className={`${controlClass} w-full sm:w-[155px] ${dateError ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100" : ""}`} /></label>{dateError && <p role="alert" className="col-span-2 text-[11px] font-medium text-rose-700">To date must be on or after the From date.</p>}</div>}
        {children}
        {onClear && <button type="button" onClick={onClear} disabled={!hasFilters} className="h-9 rounded-[9px] px-3 text-[12px] font-semibold text-[#526182] transition hover:bg-[#f5f7fb] disabled:cursor-not-allowed disabled:opacity-45">Clear filters</button>}
        {onExport && <div className="relative ml-auto"><button type="button" disabled={dateError} aria-haspopup="menu" aria-expanded={exportOpen} onClick={() => setExportOpen((open) => !open)} className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-[#dbe2f0] px-3 text-[12px] font-bold text-[#263456] transition hover:border-[#155dfc] hover:bg-[#f5f8ff] disabled:cursor-not-allowed disabled:opacity-50"><Download size={14} />{exportLabel}<ChevronDown size={13} /></button>{exportOpen && <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-40 rounded-[10px] border border-[#dbe2f0] bg-white p-1 shadow-lg"><button type="button" role="menuitem" onClick={() => { setExportOpen(false); onExport("xlsx"); }} className="block w-full rounded-md px-3 py-2 text-left text-xs font-medium text-[#263456] hover:bg-[#f5f8ff]">Excel (.xlsx)</button><button type="button" role="menuitem" onClick={() => { setExportOpen(false); onExport("csv"); }} className="block w-full rounded-md px-3 py-2 text-left text-xs font-medium text-[#263456] hover:bg-[#f5f8ff]">CSV (.csv)</button></div>}</div>}
      </div>
    </section>
  );
}
