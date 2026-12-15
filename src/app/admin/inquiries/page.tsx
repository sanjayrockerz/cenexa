"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { downloadReport } from "@/lib/admin-controls/report-export";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { InquiryEntity } from "@/types/admin";
import { getInquiryPage, getInquiriesForExport, convertInquiryToLead, convertInquiryToCustomer } from "@/lib/data/inquiries";
import { CheckCircle2 } from "lucide-react";
import { inquiryReference } from "@/lib/public-references";

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<InquiryEntity[]>([]);
  const [filter, setFilter] = useState<"ALL" | "NEW" | "CONVERTED">("ALL");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const requestId = useRef(0);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryEntity | null>(null);

  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);

  const loadData = async () => {
    const request = ++requestId.current;
    if (dateRange.error) { setListError(dateRange.error); setLoading(false); return; }
    setLoading(true);
    try {
      const result = await getInquiryPage({ query: debouncedQuery, status: filter, dateFrom: dateRange.range.from, dateTo: dateRange.range.to, page, limit: 20 });
      if (request !== requestId.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setInquiries(result.inquiries);
      setTotal(result.total);
      setTotalPages(result.totalPages);
      setListError("");
    } catch (error) {
      if (request === requestId.current) setListError(error instanceof Error ? error.message : "Unable to load inquiries.");
    } finally { if (request === requestId.current) setLoading(false); }
  };

  useAdminRefresh(loadData);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedQuery(query), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => {
    void loadData();
    return () => { requestId.current += 1; };
  }, [debouncedQuery, filter, dateRange, page]);

  const handleConvertLead = async (inq: InquiryEntity) => {
    const lead = await convertInquiryToLead(inq.id);
    if (lead) {
      setActionNotice(`Inquiry from "${inq.name}" converted to Sales Lead (${lead.leadCode}).`);
      loadData();
    }
  };

  const handleConvertCustomer = async (inq: InquiryEntity) => {
    const customer = await convertInquiryToCustomer(inq.id);
    if (customer) {
      setActionNotice(`Inquiry from "${inq.name}" converted directly to Customer (${customer.code || customer.customerCode}).`);
      loadData();
    }
  };

  const waitingForSearch = query !== debouncedQuery;
  const filteredInquiries = loading || waitingForSearch || listError ? [] : inquiries;

  return (
    <AdminModulePage
      title="Website consultation inquiries"
      description="Review and respond to requests from the website."
      badge="WORKSPACE / INQUIRIES"
      stats={[
        { label: "Matching inquiries", value: loading || waitingForSearch || listError ? "—" : String(total), change: "Selected filters" },
      ]}
    >
      <div className="space-y-4">
        {/* Notice Banner */}
        {actionNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{actionNotice}</span>
            </div>
            <button
              onClick={() => setActionNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        )}

        <AdminFilterToolbar
          search={query} onSearchChange={(value) => { setQuery(value); setPage(1); }}
          searchPlaceholder="Search name, business, email, phone or message…"
          datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }}
          dateFrom={dateFrom} dateTo={dateTo}
          onDateFromChange={(value) => { setDateFrom(value); setPage(1); }}
          onDateToChange={(value) => { setDateTo(value); setPage(1); }}
          status={filter} statuses={[{ value: "NEW", label: "New" }, { value: "CONVERTED", label: "Converted" }]}
          onStatusChange={(value) => { setFilter(value as typeof filter); setPage(1); }}
          onClear={() => { setQuery(""); setFilter("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setPage(1); }}
          onExport={(format) => { void (async () => {
            if (dateRange.error) { setListError(dateRange.error); return; }
            try {
              const matches = await getInquiriesForExport({ query, status: filter, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
              await downloadReport("cenexa-inquiries.csv", [["Submitted", "Name", "Business", "Phone", "Email", "Services", "Budget", "Message", "Status"], ...matches.map((item) => [item.createdAt, item.name, item.businessName, item.phone, item.email, item.services.join("; "), item.budgetRange, item.message, item.status === "NEW" ? "New" : item.status === "CONVERTED_LEAD" ? "Converted to lead" : item.status === "CONVERTED_CUSTOMER" ? "Converted to customer" : "Archived"])], format);
            } catch (error) { setListError(error instanceof Error ? error.message : "Unable to export inquiries."); }
          })(); }}
        />
        <p className="text-xs text-slate-500">Dates refer to inquiry submission.{!loading && !waitingForSearch && !listError && ` ${total} matching inquiries.`}</p>
        {listError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{listError}</p>}

        {/* Inquiries Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Prospect &amp; Brand</th>
                  <th className="py-2.5 px-3">Services Requested</th>
                  <th className="py-2.5 px-3">Budget Range</th>
                  <th className="py-2.5 px-3">Brief Message</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Convert Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInquiries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                      {loading || waitingForSearch ? "Loading inquiries…" : listError ? "Inquiries could not be loaded." : "No inquiries match the current filters."}
                    </td>
                  </tr>
                ) : (
                  filteredInquiries.map((inq) => (
                    <tr key={inq.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                        {inq.createdAt}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{inq.name}</div>
                        <div className="text-[11px] text-slate-500 font-medium">
                          {inq.businessName || inq.country}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {inq.phone} • {inq.email}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">{inquiryReference(inq.id, inq.createdAt)}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {inq.services.map((s: string) => (
                            <span
                              key={s}
                              className="px-1.5 py-0.5 rounded bg-blue-50 text-[#124BFF] text-[10px] font-bold"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {inq.budgetRange || "Standard"}
                      </td>
                      <td className="py-3 px-3 text-slate-600 max-w-xs truncate italic" title={inq.message}>
                        <button type="button" onClick={() => setSelectedInquiry(inq)} className="max-w-full text-left hover:text-blue-700 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-blue-700"><span className="block truncate">&ldquo;{inq.message}&rdquo;</span><span className="mt-1 block not-italic font-semibold text-blue-700">View details</span></button>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            inq.status === "NEW"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : inq.status === "CONVERTED_LEAD"
                              ? "bg-blue-50 text-[#124BFF] border border-blue-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {inq.status === "NEW"
                            ? "New Intake"
                            : inq.status === "CONVERTED_LEAD"
                            ? "Converted to Lead"
                            : inq.status === "CONVERTED_CUSTOMER" ? "Active Customer" : "Archived"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {inq.status === "NEW" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConvertLead(inq)}
                              className="px-2.5 py-1 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-[10px] shadow-2xs transition-colors"
                            >
                              To Lead
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConvertCustomer(inq)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-2xs transition-colors"
                            >
                              To Customer
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-semibold italic">Processed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div>
        </div>
      </div>
      {selectedInquiry && <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedInquiry(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="inquiry-detail-title" className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-7">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{inquiryReference(selectedInquiry.id, selectedInquiry.createdAt)}</p><h2 id="inquiry-detail-title" className="mt-1 text-xl font-bold text-[#0B1F40]">{selectedInquiry.name}</h2></div><button type="button" onClick={() => setSelectedInquiry(null)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">Close</button></div>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Company</dt><dd className="font-semibold text-slate-900">{selectedInquiry.businessName || "Not provided"}</dd></div><div><dt className="text-slate-500">Submitted</dt><dd className="font-semibold text-slate-900">{selectedInquiry.createdAt}</dd></div><div><dt className="text-slate-500">Email</dt><dd><a className="font-semibold text-blue-700 hover:underline" href={`mailto:${selectedInquiry.email}`}>{selectedInquiry.email}</a></dd></div><div><dt className="text-slate-500">Phone</dt><dd><a className="font-semibold text-blue-700 hover:underline" href={`tel:${selectedInquiry.phone}`}>{selectedInquiry.phone}</a></dd></div><div><dt className="text-slate-500">Service</dt><dd className="font-semibold text-slate-900">{selectedInquiry.services.join(", ")}</dd></div><div><dt className="text-slate-500">Budget</dt><dd className="font-semibold text-slate-900">{selectedInquiry.budgetRange || "Not provided"}</dd></div><div className="sm:col-span-2"><dt className="text-slate-500">Requirements</dt><dd className="mt-1 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 leading-6 text-slate-800">{selectedInquiry.message || "No project details were provided."}</dd></div></dl>
        </section>
      </div>}
    </AdminModulePage>
  );
}
