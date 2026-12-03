"use client";

import { X, CheckCircle2, Clock, AlertTriangle, FileText, ArrowRight } from "lucide-react";
import { Transaction } from "@/types/admin";

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

interface TransactionDrawerProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export function TransactionDrawer({ transaction, onClose }: TransactionDrawerProps) {
  if (!transaction) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Drawer Body */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 z-50 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-[#0B1F40]">
                {transaction.reference}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  transaction.status === "PAID"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : transaction.status === "PENDING"
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {transaction.status}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Recorded on {transaction.date}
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

        {/* Drawer Content */}
        <div className="p-6 flex-1 overflow-y-auto space-y-6 text-xs">
          {/* Amount Callout */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
            <span className="text-[11px] text-slate-400 font-medium">Transaction Amount</span>
            <div className="text-3xl font-extrabold text-[#0B1F40] tabular-nums mt-1">
              {formatINR(transaction.amount)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              via {transaction.method.replace("_", " ")}
            </p>
          </div>

          {/* Details List */}
          <div className="space-y-3">
            <h4 className="font-bold text-[#0B1F40] text-xs uppercase tracking-wider text-slate-400">
              Customer &amp; Division
            </h4>
            <div className="bg-white rounded-lg border border-slate-100 p-3.5 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Customer:</span>
                <span className="font-semibold text-slate-800">{transaction.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Division:</span>
                <span className="font-semibold text-slate-800">
                  {transaction.businessLine === "WEB_DEV" ? "Web Development" : "Digital Marketing"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Invoice Reference:</span>
                <span className="font-semibold text-[#124BFF] flex items-center gap-1">
                  <FileText size={12} /> {transaction.invoiceNumber}
                </span>
              </div>
            </div>
          </div>

          {/* Verification Status */}
          <div className="space-y-3">
            <h4 className="font-bold text-[#0B1F40] text-xs uppercase tracking-wider text-slate-400">
              Audit &amp; Processing
            </h4>
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-800">Bank Reconciliation Verified</p>
                  <p className="text-[11px] text-slate-400">Confirmed against bank credit advice.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-800">Ledger Entry Created</p>
                  <p className="text-[11px] text-slate-400">Mapped to journal cash accounts.</p>
                </div>
              </div>
              {transaction.status === "OVERDUE" && (
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={16} className="text-rose-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-rose-800">Attention Required</p>
                    <p className="text-[11px] text-rose-600">Pending clearance past the scheduled due date.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {transaction.transactionNotes && (
            <div className="space-y-1.5">
              <h4 className="font-bold text-[#0B1F40] text-xs uppercase tracking-wider text-slate-400">
                Notes
              </h4>
              <p className="p-3 bg-slate-50 rounded-lg text-slate-600 border border-slate-100 italic">
                &ldquo;{transaction.transactionNotes}&rdquo;
              </p>
            </div>
          )}
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            View Full Invoice <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
