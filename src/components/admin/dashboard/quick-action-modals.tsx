"use client";

import { useState } from "react";
import { X, Check } from "lucide-react";
import { MOCK_CUSTOMERS } from "@/data/admin-mock-data";

export type ModalType = "INVOICE" | "PAYMENT" | "CUSTOMER" | "EXPENSE" | null;

interface QuickActionModalsProps {
  activeModal: ModalType;
  onClose: () => void;
}

export function QuickActionModals({ activeModal, onClose }: QuickActionModalsProps) {
  const [submitted, setSubmitted] = useState(false);

  if (!activeModal) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="font-bold text-sm text-[#0B1F40]">
              {activeModal === "INVOICE" && "Create New Invoice"}
              {activeModal === "PAYMENT" && "Record Payment Entry"}
              {activeModal === "CUSTOMER" && "Add New Customer"}
              {activeModal === "EXPENSE" && "Record Company Expense"}
            </h3>
            <p className="text-[11px] text-slate-400">
              Interactive preview form with instant client-side validation
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Form Body */}
        {submitted ? (
          <div className="p-8 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Check size={24} />
            </div>
            <h4 className="font-bold text-[#0B1F40] text-sm">Action Successfully Recorded</h4>
            <p className="text-xs text-slate-500">
              Record has been added to the demonstration state.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {/* Create Invoice Form */}
            {activeModal === "INVOICE" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Customer *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white focus:ring-1 focus:ring-[#124BFF]">
                      <option value="">Select Customer</option>
                      {MOCK_CUSTOMERS.map((c) => (
                        <option key={c.id} value={c.id}>{c.companyName} ({c.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Division *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white focus:ring-1 focus:ring-[#124BFF]">
                      <option value="WEB_DEV">Web Development</option>
                      <option value="DIGITAL_MKT">Digital Marketing</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Invoice Type *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white focus:ring-1 focus:ring-[#124BFF]">
                      <option value="TAX_INVOICE">Tax Invoice (Final)</option>
                      <option value="ADVANCE_INVOICE">Advance Invoice</option>
                      <option value="CREDIT_INVOICE">Credit Invoice</option>
                      <option value="EMI_INVOICE">EMI Plan Schedule</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Due Date *</label>
                    <input type="date" required defaultValue="2026-12-15" className="w-full h-9 rounded-lg border border-slate-200 px-3 focus:ring-1 focus:ring-[#124BFF]" />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Line Item Description *</label>
                  <input type="text" required placeholder="e.g. Next.js SaaS Web Application" defaultValue="Corporate SaaS Application Development" className="w-full h-9 rounded-lg border border-slate-200 px-3 focus:ring-1 focus:ring-[#124BFF]" />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Timeline *</label>
                    <select className="w-full h-9 rounded-lg border border-slate-200 px-2 bg-white">
                      <option>One Time</option>
                      <option>Monthly</option>
                      <option>Yearly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                    <input type="number" required defaultValue="75000" className="w-full h-9 rounded-lg border border-slate-200 px-3 font-semibold text-slate-800" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">GST (18%)</label>
                    <select className="w-full h-9 rounded-lg border border-slate-200 px-2 bg-white">
                      <option>Applied (18%)</option>
                      <option>Non-GST</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {/* Record Payment Form */}
            {activeModal === "PAYMENT" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Customer *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white">
                      {MOCK_CUSTOMERS.map((c) => (
                        <option key={c.id} value={c.id}>{c.companyName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Payment Mode *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white">
                      <option>UPI / QR Code</option>
                      <option>Bank Transfer (NEFT/RTGS)</option>
                      <option>Cheque</option>
                      <option>Cash</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount Received (₹) *</label>
                    <input type="number" required defaultValue="25000" className="w-full h-9 rounded-lg border border-slate-200 px-3 font-semibold" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Transaction Ref / UTR</label>
                    <input type="text" placeholder="e.g. UTR-99882211" defaultValue="UTR-88220011" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Allocation / Notes</label>
                  <input type="text" placeholder="e.g. Advance instalment received" defaultValue="Milestone 2 cleared" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                </div>
              </>
            )}

            {/* Add Customer Form */}
            {activeModal === "CUSTOMER" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Company Name *</label>
                    <input type="text" required placeholder="e.g. Zenith Global Ltd" defaultValue="Apex Enterprises" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Contact Person *</label>
                    <input type="text" required placeholder="e.g. Rahul Verma" defaultValue="Suresh Menon" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Email *</label>
                    <input type="email" required placeholder="accounts@company.com" defaultValue="suresh@apex.in" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Phone Number *</label>
                    <input type="tel" required placeholder="+91 98450 00000" defaultValue="+91 98440 55443" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Business Line *</label>
                    <select className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white">
                      <option>Both Web Dev &amp; Marketing</option>
                      <option>Web Development</option>
                      <option>Digital Marketing</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">GSTIN (Optional)</label>
                    <input type="text" placeholder="29AAAAA0000A1Z5" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                </div>
              </>
            )}

            {/* Record Expense Form */}
            {activeModal === "EXPENSE" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Expense Category *</label>
                    <select required className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white">
                      <option>Software &amp; Cloud</option>
                      <option>Office Rent</option>
                      <option>Digital Ad Spend</option>
                      <option>Utilities &amp; Telecom</option>
                      <option>Salaries &amp; Contractors</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                    <input type="number" required defaultValue="12500" className="w-full h-9 rounded-lg border border-slate-200 px-3 font-semibold" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Vendor *</label>
                    <input type="text" required placeholder="e.g. AWS Cloud" defaultValue="Google Workspace" className="w-full h-9 rounded-lg border border-slate-200 px-3" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Business Line *</label>
                    <select className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white">
                      <option>Shared Agency Overhead</option>
                      <option>Web Development</option>
                      <option>Digital Marketing</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {/* Modal Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors"
              >
                Save Record
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
