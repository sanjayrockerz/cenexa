"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Receipt,
  FileCheck,
  Printer,
  Download,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { CustomerEntity, ServiceEntity, ProjectEntity, CommercialAgreementEntity } from "@/types/admin";
import { getCustomers } from "@/lib/data/customers";
import { getServices } from "@/lib/data/services";
import { getProjects } from "@/lib/data/projects";
import { getAgreements } from "@/lib/data/agreements";
import { getAgencySettings } from "@/lib/data/settings";
import { createInvoice, getInvoiceById, updateDraftInvoice } from "@/lib/data/invoices";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { numberToIndianRupeesWords, formatIndianRupees } from "@/lib/utils/currency";

export default function NewInvoiceWorkspacePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");
  const initialCustomerId = searchParams.get("customerId");
  const initialInvoiceType = searchParams.get("invoiceType");
  const returnTo = searchParams.get("returnTo");

  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [agreements, setAgreements] = useState<CommercialAgreementEntity[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Invoice Form State
  const [invoiceType, setInvoiceType] = useState<"TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT">("TAX_INVOICE");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedAgreementId, setSelectedAgreementId] = useState("");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });

  // Line items (fresh empty row — no hardcoded demo items)
  const [items, setItems] = useState<
    {
      id: string;
      serviceId?: string;
      occurrenceId?: string;
      description: string;
      timeline: "One-time" | "Weekly" | "Monthly" | "Yearly";
      startDate?: string;
      endDate?: string;
      discountType?: "NONE" | "FLAT_RUPEE" | "PERCENTAGE";
      discountValue?: number;
      quantity: number;
      rate: number;
    }[]
  >([
    {
      id: "item-1",
      description: "",
      timeline: "One-time",
      discountType: "NONE",
      discountValue: 0,
      quantity: 1,
      rate: 0,
    },
  ]);

  // Inline Split Payments (P1.3 — only recorded on ISSUED when explicitly confirmed)
  const [confirmSplitPayments, setConfirmSplitPayments] = useState(false);
  const [splitRows, setSplitRows] = useState<
    { id: string; mode: "CASH" | "CARD" | "UPI_QR" | "BANK_TRANSFER" | "CHEQUE"; amountRupees: number; paymentDate: string; reference: string }[]
  >([]);

  // Discounts & Tax
  const [discountType, setDiscountType] = useState<"NONE" | "FLAT" | "PERCENT">("NONE");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [gstMode, setGstMode] = useState<"NONE" | "INTRA_STATE" | "INTER_STATE">("NONE");
  const [gstRatePercent, setGstRatePercent] = useState<number>(18);
  const [advanceAppliedRupees, setAdvanceAppliedRupees] = useState<number>(0);
  const [notes, setNotes] = useState("Payment due within 14 days of invoice date.");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  useEffect(() => {
    async function loadMasterData() {
      try {
        const [cusRes, srvRes, prjRes, agRes, settingsRes] = await Promise.all([
          getCustomers(),
          getServices(),
          getProjects(),
          getAgreements().catch(() => []),
          getAgencySettings().catch(() => null),
        ]);
        if (settingsRes) {
          setGstRatePercent(settingsRes.defaultGstRate || 18);
          if (settingsRes.gstEnabled === false) setGstMode("NONE");
        }
        setCustomers(cusRes.customers);
        setServices(srvRes);
        setProjects(prjRes);
        setAgreements(agRes);

        if (draftId) {
          const draft = await getInvoiceById(draftId);
          if (draft && draft.status === "DRAFT") {
            setSelectedCustomerId(draft.customerId);
            setInvoiceType(draft.invoiceType === "CREDIT" ? "CREDIT" : draft.invoiceType === "ADVANCE_INVOICE" ? "ADVANCE_INVOICE" : "TAX_INVOICE");
            setIssueDate(draft.issueDate);
            setDueDate(draft.dueDate);
            setDiscountType(draft.discountType === "FLAT_RUPEE" ? "FLAT" : draft.discountType === "PERCENTAGE" ? "PERCENT" : "NONE");
            setDiscountValue(draft.discountValue || 0);
            setGstMode(draft.gstEnabled ? (draft.gstType === "INTER_STATE" ? "INTER_STATE" : "INTRA_STATE") : "NONE");
            setNotes(draft.notes || "");
            if (draft.items.length > 0) {
              setItems(
                draft.items.map((it) => ({
                  id: it.id,
                  serviceId: it.serviceId,
                  description: it.description,
                  timeline: it.billingTimeline === "MONTHLY" ? "Monthly" : it.billingTimeline === "YEARLY" ? "Yearly" : it.billingTimeline === "WEEKLY" ? "Weekly" : "One-time",
                  startDate: it.startDate || "",
                  endDate: it.endDate || "",
                  discountType: it.discountType || "NONE",
                  discountValue: it.discountValue || 0,
                  quantity: it.quantity,
                  rate: it.ratePaise / 100,
                }))
              );
            }
          }
        } else {
          if (initialInvoiceType === "CREDIT" || initialInvoiceType === "ADVANCE_INVOICE") {
            setInvoiceType(initialInvoiceType);
          }
          if (initialCustomerId) {
            setSelectedCustomerId(initialCustomerId);
          } else if (cusRes.customers.length > 0) {
            setSelectedCustomerId(cusRes.customers[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    loadMasterData();
  }, [draftId, initialCustomerId, initialInvoiceType]);

  const filteredCustomers = customers.filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.toLowerCase();
    return (
      c.companyName.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0];
  const customerProjects = projects.filter((p) => p.customerId === selectedCustomer?.id);
  const customerAgreements = agreements.filter((a) => a.customerId === selectedCustomer?.id);
  const selectedAgreement = agreements.find((a) => a.id === selectedAgreementId);
  const eligibleOccurrences = (selectedAgreement?.occurrences || []).filter((o) => o.state === "ELIGIBLE");
  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  const handleImportOccurrence = (occurrenceId: string) => {
    const occ = eligibleOccurrences.find((o) => o.id === occurrenceId);
    if (!occ) return;
    setItems((prev) => {
      const cleaned = prev.filter((x) => x.description.trim() !== "" || x.rate > 0);
      return [
        ...cleaned,
        {
          id: `occ-${occ.id}`,
          occurrenceId: occ.id,
          description: `${selectedAgreement?.name || "Commercial Charge"} (${occ.servicePeriodStart} to ${occ.servicePeriodEnd})`,
          timeline: "One-time",
          quantity: 1,
          rate: occ.amountPaise / 100,
        },
      ];
    });
  };

  // Line Items Manipulation
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        description: "Custom service line item",
        timeline: "One-time",
        quantity: 1,
        rate: 10000,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: string, value: unknown) => {
    setItems((prev) =>
      prev.map((itm) => (itm.id === id ? { ...itm, [field]: value } : itm))
    );
  };

  const handleSelectServicePreset = (id: string, serviceId: string) => {
    const srv = services.find((s) => s.id === serviceId);
    if (!srv) return;
    const timelineLabel =
      srv.defaultTimeline === "ONE_TIME"
        ? "One-time"
        : srv.defaultTimeline === "MONTHLY"
        ? "Monthly"
        : srv.defaultTimeline === "YEARLY"
        ? "Yearly"
        : "Weekly";

    setItems((prev) =>
      prev.map((itm) =>
        itm.id === id
          ? {
              ...itm,
              serviceId: srv.id,
              description: srv.name,
              rate: srv.defaultPricePaise / 100,
              timeline: timelineLabel as "One-time" | "Weekly" | "Monthly" | "Yearly",
            }
          : itm
      )
    );
  };

  // Financial Calculations (line-level discount -> subtotal -> invoice discount -> GST)
  const getLineNet = (itm: (typeof items)[number]) => {
    const gross = (itm.rate || 0) * (itm.quantity || 1);
    const dType = itm.discountType || "NONE";
    const dVal = itm.discountValue || 0;
    const dAmt =
      dType === "FLAT_RUPEE" ? dVal : dType === "PERCENTAGE" ? Math.round((gross * dVal) / 100) : 0;
    return Math.max(0, gross - Math.min(dAmt, gross));
  };
  const subtotal = items.reduce((sum, itm) => sum + getLineNet(itm), 0);

  let discount = 0;
  if (discountType === "FLAT") {
    discount = discountValue;
  } else if (discountType === "PERCENT") {
    discount = Math.round((subtotal * discountValue) / 100);
  }
  discount = Math.min(discount, subtotal);
  const discountedSubtotal = subtotal - discount;

  let gstAmount = 0;
  if (gstMode !== "NONE") {
    gstAmount = Math.round((discountedSubtotal * gstRatePercent) / 100);
  }

  const invoiceTotal = discountedSubtotal + gstAmount;
  const advanceApplied = Math.min(advanceAppliedRupees || 0, invoiceTotal);
  const balancePayable = Math.max(0, invoiceTotal - advanceApplied);

  const handleSave = async (status: "DRAFT" | "ISSUED") => {
    setErrorMessage(null);
    if (!selectedCustomerId) {
      setErrorMessage("Please select a customer for this invoice.");
      return;
    }
    if (items.length === 0) {
      setErrorMessage("At least one line item is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const division = selectedCustomer?.businessDivisions?.[0] || "WEB_DEV";

      const payload = {
        customerId: selectedCustomerId,
        projectId: selectedProjectId || undefined,
        agreementId: selectedAgreementId || undefined,
        businessDivision: division,
        invoiceType: (invoiceType === "CREDIT" ? "CREDIT" : invoiceType === "ADVANCE_INVOICE" ? "ADVANCE_INVOICE" : "TAX_INVOICE") as "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT",
        items: items.map((i) => ({
          serviceId: i.serviceId,
          occurrenceId: i.occurrenceId,
          description: i.description,
          ratePaise: Math.round(i.rate * 100),
          quantity: i.quantity,
          billingTimeline: (i.timeline === "One-time" ? "ONE_TIME" : i.timeline === "Monthly" ? "MONTHLY" : i.timeline === "Yearly" ? "YEARLY" : "WEEKLY") as "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY",
          startDate: i.startDate || undefined,
          endDate: i.endDate || undefined,
          discountType: i.discountType || "NONE",
          discountValue: i.discountValue || 0,
        })),
        discountType: discountType === "FLAT" ? ("FLAT_RUPEE" as const) : discountType === "PERCENT" ? ("PERCENTAGE" as const) : undefined,
        discountValue: discountType !== "NONE" ? discountValue : undefined,
        gstEnabled: gstMode !== "NONE",
        gstType: gstMode === "INTER_STATE" ? ("INTER_STATE" as const) : ("INTRA_STATE" as const),
        gstRatePercent: gstMode !== "NONE" ? gstRatePercent : 0,
        issueDate,
        dueDate,
        paymentMode:
          invoiceType === "CREDIT"
            ? ("CREDIT" as const)
            : confirmSplitPayments && splitRows.length > 0
            ? ("SPLIT" as const)
            : undefined,
        splitDetails:
          splitRows.length > 0
            ? splitRows.map((s) => ({
                mode: s.mode,
                amountPaise: Math.round((s.amountRupees || 0) * 100),
                paymentDate: s.paymentDate || issueDate,
                reference: s.reference || undefined,
              }))
            : undefined,
        confirmSplitPayments: status === "ISSUED" && confirmSplitPayments,
        advanceAppliedPaise: advanceApplied * 100,
        isDraft: status === "DRAFT",
        notes,
      };

      const created =
        draftId && status === "DRAFT"
          ? await updateDraftInvoice(draftId, payload)
          : await createInvoice(payload);

      if (created) {
        if (Object.keys(customFields).length > 0) {
          await saveCustomFieldValues("BILLING", created.id, customFields);
        }
        router.push(returnTo === "credit-emi" ? "/admin/finance/credit-emi" : "/admin/finance/invoices");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save invoice.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header & Breadcrumb Bar matching Reference Wireframe */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={returnTo === "credit-emi" ? "/admin/finance/credit-emi" : "/admin/finance/invoices"}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title={returnTo === "credit-emi" ? "Back to Credit & EMI" : "Back to invoices"}
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="text-xs text-slate-400 font-medium">
              Finance / Billing / <span className="font-bold text-slate-800">New Invoice</span>
            </div>
            <h1 className="text-xl font-black text-[#0B1F40] tracking-tight">Invoice Workspace</h1>
          </div>
        </div>

        {/* Action Buttons: Save draft & Issue invoice */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSave("DRAFT")}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-all shadow-xs cursor-pointer disabled:opacity-60"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSave("ISSUED")}
            className="px-5 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <FileCheck size={14} />
                <span>Issue invoice</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Two-Column Layout matching media_1795795175743_0e392926.png */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form & Line Items (approx 55%) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-6">
          <div>
            <h2 className="text-xl font-black text-[#0B1F40] tracking-tight mb-4">
              Create invoice
            </h2>

            {/* Billing Type Selector Pills */}
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100/80 rounded-xl">
              <button
                type="button"
                onClick={() => setInvoiceType("TAX_INVOICE")}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  invoiceType === "TAX_INVOICE"
                    ? "bg-white text-[#124BFF] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tax Invoice
              </button>
              <button
                type="button"
                onClick={() => setInvoiceType("ADVANCE_INVOICE")}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  invoiceType === "ADVANCE_INVOICE"
                    ? "bg-white text-[#124BFF] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Advance Invoice
              </button>
              <button
                type="button"
                onClick={() => setInvoiceType("CREDIT")}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  invoiceType === "CREDIT"
                    ? "bg-white text-[#124BFF] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Credit Invoice
              </button>
            </div>
          </div>

          {/* Customer & Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Customer *
              </label>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer by name, code or phone..."
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs mb-1.5"
              />
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setSelectedProjectId("");
                  setSelectedAgreementId("");
                }}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all cursor-pointer font-medium"
              >
                <option value="">Select customer</option>
                {filteredCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.code})
                  </option>
                ))}
              </select>
              {selectedCustomer && (
                <p className="text-[11px] text-slate-500">
                  {selectedCustomer.billingAddress} {selectedCustomer.gstin ? `· GSTIN: ${selectedCustomer.gstin}` : ""}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Project &amp; Commercial Agreement
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white mb-1.5"
              >
                <option value="">General / Standalone Invoice</option>
                {customerProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
              <select
                value={selectedAgreementId}
                onChange={(e) => setSelectedAgreementId(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white"
              >
                <option value="">No Commercial Agreement</option>
                {customerAgreements.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agreementCode} — {a.name}
                  </option>
                ))}
              </select>
              {eligibleOccurrences.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleImportOccurrence(e.target.value);
                    e.target.value = "";
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-blue-200 bg-blue-50 text-xs text-[#124BFF] font-semibold mt-1"
                >
                  <option value="">+ Import Eligible Billing Occurrence ({eligibleOccurrences.length})</option>
                  {eligibleOccurrences.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.triggerKey} — ₹{(o.amountPaise / 100).toLocaleString("en-IN")} (Due {o.dueDate})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Invoice Date & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Invoice date *
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Due date *
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all font-medium"
              />
            </div>
          </div>

          {/* Services & Line Items Table */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Services and line items
              </h3>
            </div>

            <div className="border border-slate-200/90 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Service &amp; Period / Line Discount</th>
                    <th className="py-2.5 px-2 w-24">Timeline</th>
                    <th className="py-2.5 px-2 w-14">Qty</th>
                    <th className="py-2.5 px-2 w-24">Rate (₹)</th>
                    <th className="py-2.5 px-3 w-24 text-right">Net</th>
                    <th className="py-2.5 px-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50 align-top">
                      <td className="p-2 space-y-1.5">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            handleItemChange(item.id, "description", e.target.value)
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-800 font-medium focus:outline-none focus:border-[#124BFF]"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <input
                            type="date"
                            aria-label="Line service start date"
                            value={item.startDate || ""}
                            onChange={(e) => handleItemChange(item.id, "startDate", e.target.value)}
                            className="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-600"
                          />
                          <span className="text-slate-400">→</span>
                          <input
                            type="date"
                            aria-label="Line service end date"
                            value={item.endDate || ""}
                            onChange={(e) => handleItemChange(item.id, "endDate", e.target.value)}
                            className="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-600"
                          />
                          <select
                            aria-label="Line discount type"
                            value={item.discountType || "NONE"}
                            onChange={(e) => handleItemChange(item.id, "discountType", e.target.value)}
                            className="h-7 px-1.5 rounded border border-slate-200 bg-white text-slate-600"
                          >
                            <option value="NONE">No line disc</option>
                            <option value="FLAT_RUPEE">Line ₹</option>
                            <option value="PERCENTAGE">Line %</option>
                          </select>
                          {(item.discountType || "NONE") !== "NONE" && (
                            <input
                              type="number"
                              min="0"
                              aria-label="Line discount value"
                              value={item.discountValue || 0}
                              onChange={(e) =>
                                handleItemChange(item.id, "discountValue", parseFloat(e.target.value) || 0)
                              }
                              className="w-16 h-7 px-1.5 rounded border border-slate-200 bg-white text-right font-mono"
                            />
                          )}
                        </div>
                      </td>
                      <td className="p-2">
                        <select
                          value={item.timeline}
                          onChange={(e) =>
                            handleItemChange(item.id, "timeline", e.target.value)
                          }
                          className="w-full h-8 px-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#124BFF]"
                        >
                          <option>One-time</option>
                          <option>Weekly</option>
                          <option>Monthly</option>
                          <option>Yearly</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(item.id, "quantity", parseInt(e.target.value) || 1)
                          }
                          className="w-full h-8 px-2 text-center rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#124BFF]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          value={item.rate}
                          onChange={(e) =>
                            handleItemChange(item.id, "rate", parseFloat(e.target.value) || 0)
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-800 font-mono text-right focus:outline-none focus:border-[#124BFF]"
                        />
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-slate-800">
                        ₹{getLineNet(item).toLocaleString("en-IN")}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#124BFF] hover:underline cursor-pointer pt-1"
            >
              <Plus size={14} /> Add service or custom line item
            </button>
          </div>

          {/* Summary Breakdown Inputs */}
          <div className="pt-4 border-t border-slate-100 space-y-3 text-xs">
            <div className="flex justify-between items-center text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-bold text-slate-800">
                ₹{subtotal.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex justify-between items-center gap-4">
              <span className="text-slate-600">Discount</span>
              <div className="flex items-center gap-2">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as "NONE" | "FLAT" | "PERCENT")}
                  className="h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
                >
                  <option value="NONE">No discount</option>
                  <option value="FLAT">Flat ₹</option>
                  <option value="PERCENT">Percent %</option>
                </select>
                {discountType !== "NONE" && (
                  <input
                    type="number"
                    min="0"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    placeholder="Value"
                    className="w-20 h-8 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
                  />
                )}
                <span className="font-mono font-bold text-slate-800 w-24 text-right">
                  -₹{discount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center gap-4">
              <span className="text-slate-600">GST ({gstMode === "NONE" ? 0 : gstRatePercent}%)</span>
              <div className="flex items-center gap-2">
                <select
                  value={gstMode}
                  onChange={(e) => setGstMode(e.target.value as "NONE" | "INTRA_STATE" | "INTER_STATE")}
                  className="h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
                >
                  <option value="NONE">Not applied</option>
                  <option value="INTRA_STATE">Intra-state (CGST + SGST)</option>
                  <option value="INTER_STATE">Inter-state (IGST)</option>
                </select>
                {gstMode !== "NONE" && (
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step={0.5}
                    value={gstRatePercent}
                    onChange={(e) => setGstRatePercent(Number(e.target.value || 0))}
                    aria-label="GST rate percent"
                    className="w-16 h-8 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
                  />
                )}
                <span className="font-mono font-bold text-slate-800 w-24 text-right">
                  {gstMode === "NONE" ? "₹0" : `+₹${gstAmount.toLocaleString("en-IN")}`}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center text-slate-800 font-bold border-t border-slate-100 pt-2">
              <span>Total</span>
              <span className="font-mono text-sm">
                ₹{invoiceTotal.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex justify-between items-center gap-4">
              <span className="text-slate-600">Advance applied</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  value={advanceAppliedRupees}
                  onChange={(e) => setAdvanceAppliedRupees(parseFloat(e.target.value) || 0)}
                  className="w-28 h-8 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
                />
                <span className="font-mono font-bold text-emerald-600 w-24 text-right">
                  -₹{advanceApplied.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center text-slate-900 font-black text-sm border-t border-slate-200 pt-2">
              <span>Balance payable</span>
              <span className="font-mono text-base text-[#124BFF]">
                ₹{balancePayable.toLocaleString("en-IN")}
              </span>
            </div>

            {invoiceType !== "CREDIT" && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmSplitPayments}
                      onChange={(e) => setConfirmSplitPayments(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Record confirmed split payments upon Issue (never for Draft)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSplitRows((prev) => [
                        ...prev,
                        { id: `sp-${Date.now()}`, mode: "CASH", amountRupees: 0, paymentDate: issueDate, reference: "" },
                      ])
                    }
                    className="text-[11px] font-bold text-[#124BFF] hover:underline"
                  >
                    + Add payment row
                  </button>
                </div>
                {splitRows.map((sp) => (
                  <div key={sp.id} className="grid grid-cols-12 gap-1.5 items-center">
                    <select
                      value={sp.mode}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === sp.id ? { ...r, mode: e.target.value as typeof sp.mode } : r))
                        )
                      }
                      className="col-span-3 h-7 px-1.5 rounded border border-slate-200 bg-white text-[11px]"
                    >
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="UPI_QR">UPI / QR</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CHEQUE">Cheque</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      placeholder="₹"
                      value={sp.amountRupees || ""}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === sp.id ? { ...r, amountRupees: parseFloat(e.target.value) || 0 } : r))
                        )
                      }
                      className="col-span-3 h-7 px-2 rounded border border-slate-200 bg-white text-[11px] font-mono text-right"
                    />
                    <input
                      type="date"
                      value={sp.paymentDate}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === sp.id ? { ...r, paymentDate: e.target.value } : r))
                        )
                      }
                      className="col-span-3 h-7 px-1 rounded border border-slate-200 bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      placeholder="Ref"
                      value={sp.reference}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === sp.id ? { ...r, reference: e.target.value } : r))
                        )
                      }
                      className="col-span-2 h-7 px-1.5 rounded border border-slate-200 bg-white text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => setSplitRows((prev) => prev.filter((r) => r.id !== sp.id))}
                      className="col-span-1 text-rose-500 text-center font-bold"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Real-Time Live Invoice Preview matching media_1795795168921_0427baed.png */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1">
            Live invoice preview
          </div>

          {/* High-Fidelity A4 Document Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md p-6 sm:p-8 space-y-6 text-slate-800 font-sans text-xs">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#124BFF] text-white font-extrabold flex items-center justify-center text-sm shadow-xs">
                  C
                </div>
                <div>
                  <strong className="block text-sm font-extrabold text-[#0B1F40] tracking-tight">
                    CENEXA
                  </strong>
                  <span className="block text-[8px] tracking-widest text-slate-400 font-bold -mt-0.5">
                    SYSTEMS
                  </span>
                </div>
              </div>

              <div className="text-right">
                <h3 className="text-xl font-black text-[#0B1F40] tracking-tight">INVOICE</h3>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Draft preview
                </span>
              </div>
            </div>

            {/* Bill To & Meta Details */}
            <div className="grid grid-cols-2 gap-4 text-[11px]">
              <div>
                <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">
                  BILL TO
                </span>
                <strong className="text-xs font-bold text-slate-900 block">
                  {selectedCustomer?.companyName || "ABC Retail Pvt. Ltd."}
                </strong>
                <span className="text-slate-500 block">
                  Customer code: {selectedCustomer?.code || "CUS-0001"}
                </span>
                <span className="text-slate-500 block truncate">
                  {selectedCustomer?.billingAddress || "Customer billing address"}
                </span>
              </div>

              <div className="space-y-1 text-right">
                <div className="flex justify-between sm:justify-end gap-2">
                  <span className="text-slate-400">Date:</span>
                  <span className="font-semibold text-slate-700">{issueDate}</span>
                </div>
                <div className="flex justify-between sm:justify-end gap-2">
                  <span className="text-slate-400">Due:</span>
                  <span className="font-semibold text-slate-700">{dueDate}</span>
                </div>
                <div className="flex justify-between sm:justify-end gap-2">
                  <span className="text-slate-400">Project:</span>
                  <span className="font-semibold text-slate-700">
                    {selectedProject?.code || "PRJ-0001"}
                  </span>
                </div>
              </div>
            </div>

            {/* Line Items Table with Dark Navy Header */}
            <div className="rounded-xl overflow-hidden border border-slate-100">
              <table className="w-full text-[11px] text-left">
                <thead className="bg-[#0B1F40] text-white font-semibold">
                  <tr>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2 px-3 text-slate-700">
                        <span className="font-medium">{item.description}</span>
                        <span className="text-[10px] text-slate-400 block">
                          {item.timeline} · Qty {item.quantity}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                        ₹{(item.rate * item.quantity).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary Block */}
            <div className="space-y-1.5 text-[11px] pt-1 border-t border-slate-100">
              <div className="flex justify-between text-slate-500">
                <span>Invoice total</span>
                <span className="font-mono font-bold text-slate-800">
                  ₹{invoiceTotal.toLocaleString("en-IN")}
                </span>
              </div>
              {advanceApplied > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Advance applied</span>
                  <span className="font-mono font-bold text-emerald-600">
                    -₹{advanceApplied.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
            </div>

            {/* Balance Payable Highlight Box matching reference */}
            <div className="bg-[#EEF4FF] rounded-xl p-4 flex items-center justify-between border border-blue-100/70">
              <div>
                <strong className="block text-xs font-bold text-[#124BFF] uppercase tracking-wider">
                  Balance payable
                </strong>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  {numberToIndianRupeesWords(balancePayable)}
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-[#124BFF]">
                ₹{balancePayable.toLocaleString("en-IN")}
              </div>
            </div>

            {/* Payment Details & Signatory */}
            <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 space-y-1">
              <strong className="text-slate-800 block text-[11px]">Payment details</strong>
              <p>Bank: HDFC Bank Ltd. · A/C: 50200012345678 · IFSC: HDFC0000123</p>
              <p>UPI VPA: cenexa@hdfcbank</p>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 text-center text-[10px] text-slate-400">
              Thank you for choosing Cenexa Systems.
            </div>

            <DynamicCustomFields
              targetModule="BILLING"
              entityId={draftId || undefined}
              values={customFields}
              onChange={setCustomFields}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
