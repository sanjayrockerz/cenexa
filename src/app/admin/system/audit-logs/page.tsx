"use client";

import { AdminModulePage } from "@/components/admin/admin-module-page";

export default function AuditLogsPage() {
  const logs = [
    { time: "2026-11-25 17:42", entity: "INVOICE", id: "INV-2026-0101", action: "UPDATE_STATUS", details: "Status updated from PENDING to PAID (₹25,000 received via UPI)", user: "Admin (admin@cenexa.com)" },
    { time: "2026-11-25 15:10", entity: "CUSTOMER", id: "CUS-005", action: "CREATE_RECORD", details: "Created customer account for Zenith Logistics", user: "Admin (admin@cenexa.com)" },
    { time: "2026-11-24 12:30", entity: "ADVANCE", id: "ADV-001", action: "MILESTONE_SETTLE", details: "Milestone 1 marked PAID on Apex Dental Clinic order", user: "Admin (admin@cenexa.com)" },
    { time: "2026-11-23 18:05", entity: "REFUND", id: "REF-2026-001", action: "ISSUE_CREDIT_NOTE", details: "Issued Credit Note CN-2026-001 for ₹15,000", user: "Admin (admin@cenexa.com)" },
  ];

  return (
    <AdminModulePage
      title="System mutation audit logs"
      description="Immutable event stream capturing all billing adjustments, payment allocations, and administrative changes."
      badge="SYSTEM / AUDIT TRAIL"
      primaryActionLabel="Export Audit Log"
      stats={[
        { label: "Total Events", value: "1,248" },
        { label: "Events Today", value: "14" },
        { label: "Security Level", value: "Cryptographic SHA-256" },
        { label: "Retention Policy", value: "7 Years (Statutory)" },
      ]}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="text-[11px] font-semibold text-slate-400 border-b border-slate-100">
              <th className="py-2.5 px-3">Timestamp</th>
              <th className="py-2.5 px-3">Entity</th>
              <th className="py-2.5 px-3">Record ID</th>
              <th className="py-2.5 px-3">Action</th>
              <th className="py-2.5 px-3">Mutation Details</th>
              <th className="py-2.5 px-3 text-right">Performed By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l, i) => (
              <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3 px-3 font-mono text-slate-500">{l.time}</td>
                <td className="py-3 px-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700">
                    {l.entity}
                  </span>
                </td>
                <td className="py-3 px-3 font-mono font-bold text-[#124BFF]">{l.id}</td>
                <td className="py-3 px-3 font-semibold text-slate-800">{l.action}</td>
                <td className="py-3 px-3 text-slate-600 max-w-sm truncate">{l.details}</td>
                <td className="py-3 px-3 text-right font-medium text-slate-500">{l.user}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminModulePage>
  );
}
