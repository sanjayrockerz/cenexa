"use client";

import { X, Printer } from "lucide-react";
import { InvoiceEntity, formatPaise } from "@/types/admin";

interface InvoicePrintModalProps {
  invoice: InvoiceEntity | null;
  onClose: () => void;
}

export function InvoicePrintModal({ invoice, onClose }: InvoicePrintModalProps) {
  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl my-8 overflow-hidden print:border-none print:shadow-none print:max-w-none print:m-0">
        {/* Top Control Bar (Hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-900 text-white print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-blue-400">{invoice.invoiceNumber}</span>
            <span className="text-xs text-slate-300">Invoice Document Preview</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#124BFF] hover:bg-blue-600 text-white text-xs font-bold rounded-lg transition-colors"
            >
              <Printer size={13} /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Invoice Page */}
        <div className="p-8 sm:p-12 text-slate-800 font-sans space-y-8 bg-white">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-slate-200 pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-[#124BFF] flex items-center justify-center text-white font-extrabold text-lg">
                  C
                </div>
                <span className="text-xl font-extrabold tracking-tight text-[#0B1F40]">CENEXA SYSTEMS</span>
              </div>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                Premium Web Engineering, AI Automations &amp; Global Performance Marketing.
              </p>
              <div className="mt-2 text-[11px] text-slate-500 font-mono">
                GSTIN: 29ABCDE1234F1Z5 | CIN: U72200KA2024PTC123456
              </div>
            </div>

            <div className="text-right space-y-1">
              <span className="inline-block px-3 py-1 rounded-md bg-blue-50 text-[#124BFF] font-bold text-xs uppercase tracking-wider">
                {invoice.invoiceType.replace("_", " ")}
              </span>
              <h1 className="text-2xl font-black font-mono text-[#0B1F40] mt-1">{invoice.invoiceNumber}</h1>
              <div className="text-xs text-slate-500">
                Issue Date: <span className="font-semibold text-slate-700">{invoice.issueDate}</span>
              </div>
              <div className="text-xs text-slate-500">
                Payment Due: <span className="font-semibold text-slate-700">{invoice.dueDate}</span>
              </div>
            </div>
          </div>

          {/* Billed To / Details */}
          <div className="grid grid-cols-2 gap-8 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block mb-1">
                Billed To
              </span>
              <div className="font-bold text-slate-900 text-sm mb-1">{invoice.customerName}</div>
              {invoice.customerGstin && (
                <div className="font-mono text-slate-600 mb-1">GSTIN: {invoice.customerGstin}</div>
              )}
              <div className="text-slate-500">Division: {invoice.businessDivision.replace("_", " ")}</div>
            </div>

            <div className="text-right">
              <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block mb-1">
                Invoice Status
              </span>
              <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    invoice.status === "PAID"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : invoice.status === "PART_PAID"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  {invoice.status}
                </span>
              </div>
              <div className="text-slate-500 mt-2">
                Settlement Mode: <span className="font-semibold text-slate-800">{invoice.paymentMode || "Standard"}</span>
              </div>
            </div>
          </div>

          {/* Line items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Item &amp; Description</th>
                  <th className="py-2.5 px-3 text-center">Timeline</th>
                  <th className="py-2.5 px-3 text-right">Unit Rate</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-4 font-semibold text-slate-800">{item.description}</td>
                    <td className="py-3 px-3 text-center text-slate-500">{item.billingTimeline.replace("_", " ")}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">{formatPaise(item.ratePaise)}</td>
                    <td className="py-3 px-3 text-center font-mono">{item.quantity}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatPaise(item.amountPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Breakdown */}
          <div className="flex justify-between items-start pt-2">
            <div className="text-xs text-slate-500 max-w-sm space-y-2">
              <div className="font-bold text-slate-700">Bank Settlement Details</div>
              <div className="font-mono text-[11px] space-y-0.5 bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div>Bank: HDFC Bank Ltd.</div>
                <div>A/C Name: Cenexa Systems Pvt Ltd</div>
                <div>A/C No: 50200084920194</div>
                <div>IFSC: HDFC0000240</div>
                <div>UPI ID: cenexa@hdfcbank</div>
              </div>
              {invoice.notes && (
                <div className="text-[11px] text-slate-500 italic mt-2">Notes: {invoice.notes}</div>
              )}
            </div>

            <div className="w-72 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-mono">{formatPaise(invoice.subtotalPaise)}</span>
              </div>
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount:</span>
                  <span className="font-mono">-{formatPaise(invoice.discountPaise)}</span>
                </div>
              )}
              {invoice.gstEnabled ? (
                <>
                  {invoice.gstType === "INTER_STATE" ? (
                    <div className="flex justify-between text-slate-600">
                      <span>IGST (18%):</span>
                      <span className="font-mono">{formatPaise(invoice.igstPaise)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST (9%):</span>
                        <span className="font-mono">{formatPaise(invoice.cgstPaise)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST (9%):</span>
                        <span className="font-mono">{formatPaise(invoice.sgstPaise)}</span>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="flex justify-between text-slate-400 italic">
                  <span>GST:</span>
                  <span>Non-GST</span>
                </div>
              )}
              <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-sm text-[#0B1F40]">
                <span>Total Amount:</span>
                <span className="font-mono">{formatPaise(invoice.totalPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Amount Paid:</span>
                <span className="font-mono text-emerald-600 font-semibold">{formatPaise(invoice.paidPaise)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-rose-600 pt-1 border-t border-slate-100">
                <span>Balance Due:</span>
                <span className="font-mono">{formatPaise(invoice.balancePaise)}</span>
              </div>
            </div>
          </div>

          {/* Footer Signature */}
          <div className="border-t border-slate-200 pt-8 flex justify-between items-end text-xs text-slate-500">
            <div>
              <p>Thank you for partnering with Cenexa Systems.</p>
              <p className="text-[10px] text-slate-400 mt-0.5">This is a computer-generated tax invoice document.</p>
            </div>
            <div className="text-right">
              <div className="h-10 border-b border-dashed border-slate-300 w-40 mb-1" />
              <div className="font-bold text-slate-700">Authorized Signatory</div>
              <div className="text-[10px] text-slate-400">Cenexa Systems Pvt Ltd</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
