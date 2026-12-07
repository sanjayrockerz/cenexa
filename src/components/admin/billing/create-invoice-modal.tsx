"use client";

import { useEffect, useRef, useState } from "react";
import { X, Plus, Trash2, Check, AlertCircle } from "lucide-react";
import { CustomerEntity, ServiceEntity, InvoiceItemEntity, SplitPaymentDetail, AdvanceOrderEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import { CreateInvoiceInput } from "@/lib/data/invoices";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS, type NewPaymentMethod } from "@/lib/admin-controls/payment-methods";

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: CustomerEntity[];
  services: ServiceEntity[];
  advances: AdvanceOrderEntity[];
  onSuccess: (input: CreateInvoiceInput) => Promise<void>;
}

export function CreateInvoiceModal({
  isOpen,
  onClose,
  customers,
  services,
  advances,
  onSuccess,
}: CreateInvoiceModalProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || "");
  const [selectedAdvanceId, setSelectedAdvanceId] = useState("");
  const [advanceAppliedRupees, setAdvanceAppliedRupees] = useState(0);
  const creationKey = useRef<string | null>(null);
  const [businessDivision, setBusinessDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("WEB_DEV");
  const [invoiceType, setInvoiceType] = useState<"TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT" | "EMI">("TAX_INVOICE");

  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split("T")[0];
  });

  const [items, setItems] = useState<
    {
      serviceId?: string;
      description: string;
      rateRupees: number;
      quantity: number;
      billingTimeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
    }[]
  >([
    {
      serviceId: services[0]?.id,
      description: services[0]?.name || "Web Development Service",
      rateRupees: services[0] ? services[0].defaultPricePaise / 100 : 50000,
      quantity: 1,
      billingTimeline: services[0]?.defaultTimeline || "ONE_TIME",
    },
  ]);

  const [discountType, setDiscountType] = useState<"NONE" | "FLAT_RUPEE" | "PERCENTAGE">("NONE");
  const [discountValue, setDiscountValue] = useState<number>(0);

  const [gstEnabled, setGstEnabled] = useState(true);
  const [gstType, setGstType] = useState<"INTRA_STATE" | "INTER_STATE">("INTRA_STATE");
  const [gstRatePercent, setGstRatePercent] = useState(18);

  const [paymentMode, setPaymentMode] = useState<
    NewPaymentMethod | "CREDIT" | "SPLIT"
  >("BANK_TRANSFER");

  const [splitItems, setSplitItems] = useState<
    { mode: NewPaymentMethod; amountRupees: number; reference: string; paymentDate: string }[]
  >([{ mode: "BANK_TRANSFER", amountRupees: 0, reference: "", paymentDate: new Date().toISOString().slice(0, 10) }]);

  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmSplitPayments, setConfirmSplitPayments] = useState(false);
  const [showAdvancedBilling, setShowAdvancedBilling] = useState(false);

  useEffect(() => {
    if (!selectedCustomerId && customers[0]?.id) setSelectedCustomerId(customers[0].id);
  }, [customers, selectedCustomerId]);

  if (!isOpen) return null;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
  const customerAdvances = advances.filter((advance) => advance.customerId === selectedCustomerId && advance.status !== "CANCELLED" && advance.balancePaise > 0 && advance.businessDivision === businessDivision);
  const selectedAdvance = customerAdvances.find((advance) => advance.id === selectedAdvanceId);

  // Calculations in Paise
  const subtotalPaise = items.reduce(
    (sum, itm) => sum + rupeesToPaise(itm.rateRupees || 0) * (itm.quantity || 1),
    0
  );

  let discountPaise = 0;
  if (discountType === "FLAT_RUPEE") {
    discountPaise = rupeesToPaise(discountValue);
  } else if (discountType === "PERCENTAGE") {
    discountPaise = Math.round((subtotalPaise * (discountValue || 0)) / 100);
  }
  discountPaise = Math.min(discountPaise, subtotalPaise);
  const discountedSubtotal = subtotalPaise - discountPaise;

  let totalTaxPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (gstEnabled) {
    totalTaxPaise = Math.round((discountedSubtotal * gstRatePercent) / 100);
    if (gstType === "INTER_STATE") {
      igstPaise = totalTaxPaise;
    } else {
      cgstPaise = Math.floor(totalTaxPaise / 2);
      sgstPaise = totalTaxPaise - cgstPaise;
    }
  }

  const grandTotalPaise = discountedSubtotal + totalTaxPaise;

  const handleServiceChange = (index: number, serviceId: string) => {
    const srv = services.find((s) => s.id === serviceId);
    if (!srv) return;
    const next = [...items];
    next[index] = {
      ...next[index],
      serviceId: srv.id,
      description: srv.name,
      rateRupees: srv.defaultPricePaise / 100,
      billingTimeline: srv.defaultTimeline,
    };
    setItems(next);
  };

  const handleAddItem = () => {
    const srv = services[0];
    setItems([
      ...items,
      {
        serviceId: srv?.id,
        description: srv ? srv.name : "Custom Item",
        rateRupees: srv ? srv.defaultPricePaise / 100 : 10000,
        quantity: 1,
        billingTimeline: srv ? srv.defaultTimeline : "ONE_TIME",
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedCustomerId) {
      setErrorMsg("Please select a customer");
      return;
    }

    if (items.some((i) => !i.description.trim() || i.rateRupees <= 0)) {
      setErrorMsg("Please fill in valid service descriptions and rates");
      return;
    }
    if (advanceAppliedRupees > 0 && (!selectedAdvance || rupeesToPaise(advanceAppliedRupees) > Math.min(selectedAdvance.balancePaise, grandTotalPaise))) {
      setErrorMsg("Advance allocation must fit both the selected advance balance and invoice total.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateInvoiceInput = {
        idempotencyKey: creationKey.current || (creationKey.current = crypto.randomUUID()),
        customerId: selectedCustomerId,
        businessDivision,
        invoiceType,
        issueDate,
        dueDate,
        items: items.map((itm) => ({
          serviceId: itm.serviceId,
          description: itm.description,
          ratePaise: rupeesToPaise(itm.rateRupees),
          quantity: itm.quantity,
          billingTimeline: itm.billingTimeline,
        })),
        discountType: discountType === "NONE" ? undefined : discountType,
        discountValue: discountType === "NONE" ? undefined : discountValue,
        gstEnabled,
        gstType: gstEnabled ? gstType : undefined,
        gstRatePercent: gstEnabled ? gstRatePercent : 18,
        paymentMode,
        confirmSplitPayments: paymentMode === "SPLIT" && confirmSplitPayments,
        splitDetails:
          paymentMode === "SPLIT"
            ? splitItems.map((s) => ({
                mode: s.mode,
                amountPaise: rupeesToPaise(s.amountRupees),
                reference: s.reference,
                paymentDate: s.paymentDate,
              }))
            : undefined,
        notes,
        advanceId: advanceAppliedRupees > 0 ? selectedAdvanceId : undefined,
        advanceAppliedPaise: rupeesToPaise(advanceAppliedRupees),
      };

      await onSuccess(payload);
      creationKey.current = null;
      onClose();
    } catch (err: unknown) {
      const e = err as { message?: string };
      setErrorMsg(e.message || "Failed to create invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-4xl my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#124BFF] flex items-center justify-center text-white font-bold text-sm">
              ₹
            </div>
            <div>
              <h2 className="text-base font-bold">Create Invoice</h2>
              <p className="text-xs text-slate-300">Add a customer charge with clear collection and tax details.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Top Options Bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            {/* Invoice Type */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Type</label>
              <select
                value={invoiceType}
                onChange={(e) => {
                  const val = e.target.value as CreateInvoiceInput["invoiceType"];
                  setInvoiceType(val);
                  if (val === "CREDIT") setPaymentMode("CREDIT");
                }}
                className="w-full text-xs font-medium px-3 py-2 bg-white rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#124BFF]"
              >
                <option value="TAX_INVOICE">Tax Invoice (Final GST/Non-GST)</option>
                <option value="ADVANCE_INVOICE">Advance Invoice (Deposit Ahead)</option>
                <option value="CREDIT">Credit (Part-payments over time)</option>
                <option value="EMI">EMI (Monthly scheduled installments)</option>
              </select>
            </div>

            {/* Business Division */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Business Division</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBusinessDivision("WEB_DEV")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                    businessDivision === "WEB_DEV"
                      ? "bg-[#124BFF] text-white border-[#124BFF]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Web Dev
                </button>
                <button
                  type="button"
                  onClick={() => setBusinessDivision("DIGITAL_MKT")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                    businessDivision === "DIGITAL_MKT"
                      ? "bg-[#124BFF] text-white border-[#124BFF]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Digital Mkt
                </button>
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Date</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 focus:ring-2 focus:ring-[#124BFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 focus:ring-2 focus:ring-[#124BFF]"
                />
              </div>
            </div>
          </div>

          {/* Customer Selection & Details */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-900 tracking-wide uppercase">
              1. Customer Information
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Select Customer</label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => { setSelectedCustomerId(e.target.value); setSelectedAdvanceId(""); setAdvanceAppliedRupees(0); }}
                  className="w-full text-xs font-medium px-3 py-2 bg-white rounded-lg border border-slate-200 focus:ring-2 focus:ring-[#124BFF]"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.companyName} ({c.contactPerson})
                    </option>
                  ))}
                </select>
              </div>

              {selectedCustomer && (
                <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-100 text-xs text-slate-600 space-y-1">
                  <div className="font-bold text-slate-900 flex justify-between">
                    <span>{selectedCustomer.companyName}</span>
                    <span className="font-mono text-blue-700">{selectedCustomer.gstin || "Non-GST Registered"}</span>
                  </div>
                  <div>Phone: {selectedCustomer.phone} | Email: {selectedCustomer.email}</div>
                  <div className="text-[11px] text-slate-500 truncate">{selectedCustomer.billingAddress}</div>
                </div>
              )}
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div><h3 className="text-xs font-bold text-slate-900">Apply an existing advance</h3><p className="mt-1 text-[11px] text-slate-500">This reduces the invoice balance and links the allocation. It does not create another cash receipt.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-600">Advance order
                <select value={selectedAdvanceId} onChange={(event) => { setSelectedAdvanceId(event.target.value); setAdvanceAppliedRupees(0); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <option value="">Do not apply an advance</option>
                  {customerAdvances.map((advance) => <option key={advance.id} value={advance.id}>{advance.advanceNumber} · {formatPaise(advance.balancePaise)} available</option>)}
                </select>
              </label>
              {selectedAdvance && <label className="text-xs font-medium text-slate-600">Amount to allocate (₹)
                <NumericInput min={0} max={Math.min(selectedAdvance.balancePaise, grandTotalPaise) / 100} value={advanceAppliedRupees} onValueChange={setAdvanceAppliedRupees} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
                <span className="mt-1 block text-[10px] text-slate-500">Maximum available: {formatPaise(Math.min(selectedAdvance.balancePaise, grandTotalPaise))}</span>
              </label>}
            </div>
            {advanceAppliedRupees > 0 && <p className="text-xs font-semibold text-blue-800">Invoice balance after advance: {formatPaise(Math.max(0, grandTotalPaise - rupeesToPaise(advanceAppliedRupees)))}</p>}
          </section>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-900 tracking-wide uppercase">
                2. Services &amp; Line Items
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-[#124BFF] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <Plus size={13} /> Add Item
              </button>
              <button
                type="button"
                onClick={() => setShowAdvancedBilling((open) => !open)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {showAdvancedBilling ? "Hide advanced billing" : "Advanced billing settings"}
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 p-3 bg-white rounded-xl border border-slate-200 items-center hover:border-slate-300 transition-colors"
                >
                  {/* Service selector */}
                  <div className="col-span-12 md:col-span-4">
                    <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Rate Card Service</label>
                    <select
                      value={item.serviceId || ""}
                      onChange={(e) => handleServiceChange(idx, e.target.value)}
                      className="w-full text-xs px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-200"
                    >
                      <option value="">Custom Service</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} - {s.name} ({formatPaise(s.defaultPricePaise)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Description */}
                  <div className="col-span-12 md:col-span-3">
                    <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Line Description</label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].description = e.target.value;
                        setItems(next);
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200"
                      placeholder="Service details..."
                    />
                  </div>

                  {/* Timeline */}
                  {showAdvancedBilling && <div className="col-span-12 md:col-span-2">
                    <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Timeline</label>
                    <select
                      value={item.billingTimeline}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].billingTimeline = e.target.value as InvoiceItemEntity["billingTimeline"];
                        setItems(next);
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200"
                    >
                      <option value="ONE_TIME">One Time</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="YEARLY">Yearly</option>
                    </select>
                  </div>}

                  {/* Rate */}
                  <div className="col-span-4 md:col-span-1">
                    <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Rate (₹)</label>
                    <NumericInput
                      value={item.rateRupees}
                      min={0}
                      onValueChange={(rateRupees) => {
                        const next = [...items];
                        next[idx].rateRupees = rateRupees;
                        setItems(next);
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 text-right"
                    />
                  </div>

                  {/* Quantity */}
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-[10px] text-slate-400 font-semibold mb-0.5">Qty</label>
                    <NumericInput
                      integerOnly
                      min={1}
                      value={item.quantity}
                      onValueChange={(quantity) => {
                        const next = [...items];
                        next[idx].quantity = quantity;
                        setItems(next);
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 text-center"
                    />
                  </div>

                  {/* Delete button */}
                  <div className="col-span-2 md:col-span-1 flex justify-end pt-3">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      disabled={items.length <= 1}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Taxes & Discounts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            {/* Discount Section */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-800">Discount</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDiscountType("NONE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    discountType === "NONE" ? "bg-white text-slate-900 border-slate-400 shadow-sm" : "text-slate-500 border-slate-200"
                  }`}
                >
                  None
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType("FLAT_RUPEE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    discountType === "FLAT_RUPEE" ? "bg-white text-slate-900 border-slate-400 shadow-sm" : "text-slate-500 border-slate-200"
                  }`}
                >
                  Flat ₹
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType("PERCENTAGE")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    discountType === "PERCENTAGE" ? "bg-white text-slate-900 border-slate-400 shadow-sm" : "text-slate-500 border-slate-200"
                  }`}
                >
                  Percentage %
                </button>
              </div>

              {discountType !== "NONE" && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600">
                    {discountType === "FLAT_RUPEE" ? "Discount in ₹:" : "Discount in %:"}
                  </span>
                  <NumericInput
                    min={0}
                    max={discountType === "PERCENTAGE" ? 100 : undefined}
                    value={discountValue}
                    onValueChange={setDiscountValue}
                    className="w-28 text-xs px-2.5 py-1.5 bg-white rounded-lg border border-slate-200"
                  />
                  <span className="text-xs text-emerald-600 font-bold">
                    -{formatPaise(discountPaise)}
                  </span>
                </div>
              )}
            </div>

            {/* GST Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">GST Compliance</label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gstEnabled}
                    onChange={(e) => setGstEnabled(e.target.checked)}
                    className="rounded text-[#124BFF] focus:ring-blue-500"
                  />
                  <span className="text-xs font-semibold text-slate-700">Enable GST (18%)</span>
                </label>
              </div>

              {gstEnabled && (
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="radio"
                      name="gstType"
                      checked={gstType === "INTRA_STATE"}
                      onChange={() => setGstType("INTRA_STATE")}
                    />
                    Intra-State (9% CGST + 9% SGST)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="radio"
                      name="gstType"
                      checked={gstType === "INTER_STATE"}
                      onChange={() => setGstType("INTER_STATE")}
                    />
                    Inter-State (18% IGST)
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Payment Mode Selection */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-900 tracking-wide uppercase">
              3. Payment &amp; Settlement Mode
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {[
                ...PAYMENT_METHOD_OPTIONS.map((option) => ({ id: option.value, label: option.label })),
                { id: "CREDIT" as const, label: "Credit" },
                { id: "SPLIT" as const, label: "Split" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMode(m.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-bold border transition-colors ${
                    paymentMode === m.id
                      ? "bg-[#124BFF] text-white border-[#124BFF]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentMode === "SPLIT" && (
              <div className="p-3 bg-blue-50/40 rounded-xl border border-blue-100 space-y-2">
                <div className="text-xs font-semibold text-slate-700">Split Payment Details:</div>
                <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                  <input type="checkbox" checked={confirmSplitPayments} onChange={(event) => setConfirmSplitPayments(event.target.checked)} className="mt-0.5" />
                  <span>I confirm these amounts were actually received. Leave unchecked to save the invoice without recording receipts.</span>
                </label>
                {splitItems.map((s, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <select
                      value={s.mode}
                      onChange={(e) => {
                        const next = [...splitItems];
                        next[idx].mode = e.target.value as NewPaymentMethod;
                        setSplitItems(next);
                      }}
                      className="text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <NumericInput
                      min={0}
                      value={s.amountRupees}
                      onValueChange={(value) => {
                        const next = [...splitItems];
                        next[idx].amountRupees = value;
                        setSplitItems(next);
                      }}
                      aria-label={`Confirmed receipt amount ${idx + 1} in rupees`}
                      placeholder="Amount INR"
                      className="w-32 text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-right"
                    />
                    <input
                      type="text"
                      placeholder="Txn reference..."
                      value={s.reference}
                      onChange={(e) => {
                        const next = [...splitItems];
                        next[idx].reference = e.target.value;
                        setSplitItems(next);
                      }}
                      className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Terms</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 50% milestone advance billed, net 15 days payment terms."
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
            />
          </div>

          {/* Summary Box */}
          <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Subtotal:</span>
              <span className="font-mono">{formatPaise(subtotalPaise)}</span>
            </div>
            {discountPaise > 0 && (
              <div className="flex justify-between text-xs text-emerald-400">
                <span>Discount:</span>
                <span className="font-mono">-{formatPaise(discountPaise)}</span>
              </div>
            )}
            {gstEnabled && (
              <>
                {gstType === "INTRA_STATE" ? (
                  <>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>CGST (9%):</span>
                      <span className="font-mono">{formatPaise(cgstPaise)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>SGST (9%):</span>
                      <span className="font-mono">{formatPaise(sgstPaise)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>IGST (18%):</span>
                    <span className="font-mono">{formatPaise(igstPaise)}</span>
                  </div>
                )}
              </>
            )}
            <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
              <div>
                <span className="text-sm font-bold">Grand Total:</span>
                <span className="text-[10px] text-slate-400 ml-2">
                  ({gstEnabled ? "Tax Inclusive" : "Non-GST"})
                </span>
              </div>
              <span className="text-lg font-bold text-emerald-400 font-mono">
                {formatPaise(grandTotalPaise)}
              </span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 rounded-lg shadow-sm transition-colors disabled:opacity-50"
            >
              <Check size={14} /> {isSubmitting ? "Generating..." : "Raise Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
