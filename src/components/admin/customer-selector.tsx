"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LoaderCircle, Search, X } from "lucide-react";
import { getCustomerById, getCustomers } from "@/lib/data/customers";
import { customerCodeLabel } from "@/lib/admin-controls/display-labels";

interface CustomerOption { id: string; code: string; companyName: string; phone: string }

export function CustomerSelector({ value, onChange, initialCustomers = [], label = "Customer" }: {
  value: string;
  onChange: (id: string) => void;
  initialCustomers?: { id: string; code: string; name: string }[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<CustomerOption[]>(initialCustomers.map((customer) => ({ ...customer, companyName: customer.name, phone: "" })));
  const [selected, setSelected] = useState<CustomerOption | null>(options.find((option) => option.id === value) || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = ++requestId.current;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const result = await getCustomers({ query: query.trim(), status: "ALL", page: 1, limit: 30, sortField: "companyName", sortOrder: "asc" });
        if (id === requestId.current) setOptions(result.customers.map((customer) => ({ id: customer.id, code: customer.code, companyName: customer.companyName, phone: customer.phone })));
      } catch (loadError) {
        if (id === requestId.current) setError(loadError instanceof Error ? loadError.message : "Could not search customers.");
      } finally { if (id === requestId.current) setLoading(false); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    if (!value) { setSelected(null); return; }
    const known = options.find((option) => option.id === value);
    if (known) { setSelected(known); return; }
    let active = true;
    void getCustomerById(value).then((customer) => {
      if (active && customer) setSelected({ id: customer.id, code: customer.code, companyName: customer.companyName, phone: customer.phone });
    }).catch(() => { if (active) setSelected(null); });
    return () => { active = false; };
  }, [value, options]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return <div ref={root} className="relative min-w-0">
    <label className="sr-only">{label}</label>
    <div className="relative">
      <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input role="combobox" aria-label={label} aria-expanded={open} aria-controls="customer-selector-options" aria-autocomplete="list" value={open ? query : selected ? `${customerCodeLabel(selected.code)} — ${selected.companyName}` : ""} onFocus={() => { setOpen(true); setQuery(""); }} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} placeholder="All Customers · Search name, code or phone" className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-16 text-xs text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
      {value && <button type="button" aria-label="Clear customer filter" onClick={() => { onChange(""); setSelected(null); setQuery(""); }} className="absolute right-8 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"><X size={14} /></button>}
      <button type="button" aria-label={open ? "Close customer selector" : "Open customer selector"} onClick={() => { setOpen((current) => !current); setQuery(""); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400"><ChevronDown size={14} /></button>
    </div>
    {open && <div id="customer-selector-options" role="listbox" aria-label="Customers" className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
      <button type="button" role="option" aria-selected={!value} onClick={() => { onChange(""); setSelected(null); setOpen(false); }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">All Customers{!value && <Check size={14} />}</button>
      {loading && <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" />Searching customers…</div>}
      {error && <p role="alert" className="px-3 py-2 text-xs text-rose-700">{error}</p>}
      {!loading && !error && options.length === 0 && <p className="px-3 py-3 text-xs text-slate-500">No customers match this search.</p>}
      {options.map((customer) => <button key={customer.id} type="button" role="option" aria-selected={value === customer.id} onClick={() => { setSelected(customer); onChange(customer.id); setOpen(false); setQuery(""); }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-blue-50"><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-800">{customerCodeLabel(customer.code)} — {customer.companyName}</span><span className="block text-[10px] text-slate-500">{customer.phone || "Phone unavailable"}</span></span>{value === customer.id && <Check size={14} className="ml-2 shrink-0 text-blue-600" />}</button>)}
    </div>}
  </div>;
}
