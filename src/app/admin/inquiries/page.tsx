"use client";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { InquiryEntity } from "@/types/admin";
import { getInquiries, convertInquiryToLead, convertInquiryToCustomer } from "@/lib/data/inquiries";
import { CheckCircle2 } from "lucide-react";

export default function InquiriesPage() {
  const [inquiries, setInquiries] = useState<InquiryEntity[]>([]);
  const [filter, setFilter] = useState<"ALL" | "NEW" | "CONVERTED">("ALL");
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadData = async () => {
    const data = await getInquiries();
    setInquiries(data);
  };

  useEffect(() => {
    loadData();
  }, []);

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

  const filteredInquiries = inquiries.filter((inq) => {
    if (filter === "NEW") return inq.status === "NEW";
    if (filter === "CONVERTED") return inq.status === "CONVERTED_LEAD" || inq.status === "CONVERTED_CUSTOMER";
    return true;
  });

  const newCount = inquiries.filter((i) => i.status === "NEW").length;
  const convertedCount = inquiries.filter((i) => i.status !== "NEW").length;

  return (
    <AdminModulePage
      title="Website consultation inquiries"
      description="Real-time intake queue from public consultation forms with one-click conversion to CRM leads."
      badge="WORKSPACE / INQUIRIES"
      stats={[
        { label: "New Inquiries", value: String(newCount), change: "Action required" },
        { label: "Converted to Business", value: String(convertedCount) },
        { label: "Total Captured", value: String(inquiries.length) },
        { label: "Avg Response Time", value: "1.4 hrs" },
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

        {/* Filter Bar */}
        <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(["ALL", "NEW", "CONVERTED"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilter(mode)}
                className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                  filter === mode
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {mode === "ALL" ? "All Inquiries" : mode === "NEW" ? `New Alerts (${newCount})` : "Converted"}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-400">
            Showing {filteredInquiries.length} intake submissions
          </span>
        </div>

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
                      No inquiries match the current filter.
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
                        &ldquo;{inq.message}&rdquo;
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
                            : "Active Customer"}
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
      </div>
    </AdminModulePage>
  );
}
