"use client";

import { useEffect, useState } from "react";
import { X, Check, AlertCircle, Loader2 } from "lucide-react";
import type { CustomerEntity, InvoiceEntity } from "@/types/admin";
import { getCustomers, createCustomer } from "@/lib/data/customers";
import { getInvoices, createInvoice } from "@/lib/data/invoices";
import { recordPayment } from "@/lib/data/payments";
import { createExpense } from "@/lib/data/expenses";

export type ModalType = "INVOICE" | "PAYMENT" | "CUSTOMER" | "EXPENSE" | null;

interface QuickActionModalsProps {
  activeModal: ModalType;
  onClose: () => void;
  onSuccess?: () => void;
}

export function QuickActionModals({
  activeModal,
  onClose,
  onSuccess,
}: QuickActionModalsProps) {
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Customer fields
  const [companyName, setCompanyName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [division, setDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");

  // Invoice fields
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [invoiceType, setInvoiceType] = useState<"TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT">("TAX_INVOICE");
  const [itemDesc, setItemDesc] = useState("Website Development");
  const [amountRupees, setAmountRupees] = useState("");

  // Payment fields
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [paymentMode, setPaymentMode] = useState<"UPI_QR" | "BANK_TRANSFER" | "CASH" | "CARD" | "CHEQUE">("UPI_QR");

  // Expense fields
  const [vendorName, setVendorName] = useState("");
  const [expenseCategory, setExpenseCategory] = useState<
    "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER"
  >("SOFTWARE");

  useEffect(() => {
    if (!activeModal) return;
    setErrorMsg(null);
    setSubmitted(false);
    if (activeModal === "INVOICE") {
      getCustomers({ status: "ACTIVE" }).then((r) => setCustomers(r.customers)).catch(() => {});
    }
    if (activeModal === "PAYMENT") {
      getInvoices()
        .then((list) =>
          setInvoices(list.filter((i) => i.status !== "PAID" && i.status !== "DRAFT" && i.balancePaise > 0))
        )
        .catch(() => {});
    }
  }, [activeModal]);

  if (!activeModal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (activeModal === "CUSTOMER") {
        const res = await createCustomer({
          companyName,
          contactPerson,
          phone,
          email,
          billingAddress,
          businessDivisions: [division],
        });
        if (!res.success) throw new Error(res.error || "Failed to create customer.");
      } else if (activeModal === "INVOICE") {
        const ratePaise = Math.round((parseFloat(amountRupees) || 0) * 100);
        if (!selectedCustomerId || ratePaise <= 0) {
          throw new Error("Please select a customer and enter a valid positive amount.");
        }
        const today = new Date().toISOString().split("T")[0];
        const due = new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
        await createInvoice({
          customerId: selectedCustomerId,
          businessDivision: division,
          invoiceType,
          items: [
            {
              description: itemDesc || "Service Charge",
              ratePaise,
              quantity: 1,
              billingTimeline: "ONE_TIME",
            },
          ],
          gstEnabled: false,
          gstRatePercent: 18,
          issueDate: today,
          dueDate: due,
          isDraft: false,
        });
      } else if (activeModal === "PAYMENT") {
        const amtPaise = Math.round((parseFloat(amountRupees) || 0) * 100);
        if (!selectedInvoiceId || amtPaise <= 0) {
          throw new Error("Please select an invoice and enter a valid payment amount.");
        }
        await recordPayment({
          invoiceId: selectedInvoiceId,
          amountPaise: amtPaise,
          paymentMode,
          paymentDate: new Date().toISOString().split("T")[0],
        });
      } else if (activeModal === "EXPENSE") {
        const amtPaise = Math.round((parseFloat(amountRupees) || 0) * 100);
        if (!vendorName.trim() || amtPaise <= 0) {
          throw new Error("Please enter a vendor name and positive expense amount.");
        }
        await createExpense({
          category: expenseCategory,
          businessDivision: division,
          vendorName: vendorName.trim(),
          amountPaise: amtPaise,
          paymentMode,
          expenseDate: new Date().toISOString().split("T")[0],
          isRecurring: false,
        });
      }

      setSubmitted(true);
      onSuccess?.();
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 900);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="font-bold text-sm text-[#0B1F40]">
              {activeModal === "INVOICE" && "Create New Invoice"}
              {activeModal === "PAYMENT" && "Record Payment Entry"}
              {activeModal === "CUSTOMER" && "Add New Customer"}
              {activeModal === "EXPENSE" && "Record Company Expense"}
            </h3>
            <p className="text-[11px] text-slate-400">
              Persists directly to Cenexa Supabase PostgreSQL
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center"
          >
            <X size={17} />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Check size={24} />
            </div>
            <h4 className="font-bold text-[#0B1F40] text-sm">Saved to Database</h4>
            <p className="text-xs text-slate-500">Record persisted successfully.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {activeModal === "CUSTOMER" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Company Name *</label>
                    <input
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Contact Person *</label>
                    <input
                      required
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Phone *</label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Billing Address *</label>
                  <input
                    required
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Division *</label>
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                  >
                    <option value="WEB_DEV">Web Development</option>
                    <option value="DIGITAL_MKT">Digital Marketing</option>
                  </select>
                </div>
              </>
            )}

            {activeModal === "INVOICE" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Customer *</label>
                    <select
                      required
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                    >
                      <option value="">Select Customer</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Invoice Type *</label>
                    <select
                      value={invoiceType}
                      onChange={(e) => setInvoiceType(e.target.value as "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT")}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                    >
                      <option value="TAX_INVOICE">Tax Invoice</option>
                      <option value="ADVANCE_INVOICE">Advance Invoice</option>
                      <option value="CREDIT">Credit Invoice</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Line Item *</label>
                    <input
                      required
                      value={itemDesc}
                      onChange={(e) => setItemDesc(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                </div>
              </>
            )}

            {activeModal === "PAYMENT" && (
              <>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Open Invoice *</label>
                  <select
                    required
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                  >
                    <option value="">Select Invoice</option>
                    {invoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — {inv.customerName} (Due ₹{(inv.balancePaise / 100).toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Payment Mode *</label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                    >
                      <option value="UPI_QR">UPI / QR</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {activeModal === "EXPENSE" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Vendor / Payee *</label>
                    <input
                      required
                      value={vendorName}
                      onChange={(e) => setVendorName(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Category *</label>
                    <select
                      value={expenseCategory}
                      onChange={(e) => setExpenseCategory(e.target.value as typeof expenseCategory)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                    >
                      <option value="SOFTWARE">Software</option>
                      <option value="OWN_ADS">Own Ads</option>
                      <option value="RENT">Rent</option>
                      <option value="UTILITIES">Utilities</option>
                      <option value="TRAVEL">Travel</option>
                      <option value="TOOLS">Tools</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Payment Mode *</label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="UPI_QR">UPI / QR</option>
                      <option value="CARD">Card</option>
                      <option value="CASH">Cash</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                <span>Save Record</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
