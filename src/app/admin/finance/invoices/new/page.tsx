"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Receipt,
  FileCheck,
  Download,
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { CustomerEntity, ProjectEntity, InvoiceEntity } from "@/types/admin";
import { getCustomers } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { getAgencySettings } from "@/lib/data/settings";
import { createInvoice, getInvoiceById, updateDraftInvoice } from "@/lib/data/invoices";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { formatIndianRupees } from "@/lib/utils/currency";
import { InvoiceShareButton } from "@/components/admin/billing/invoice-share-button";
import { addBusinessCalendarDays, getBusinessDateString } from "@/lib/admin-controls/date-range";

function formatDocumentDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

export default function NewInvoiceWorkspacePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");
  const initialCustomerId = searchParams.get("customerId");
  const initialProjectId = searchParams.get("projectId");
  const initialInvoiceType = searchParams.get("invoiceType");
  const returnTo = searchParams.get("returnTo");

  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [projects, setProjects] = useState<ProjectEntity[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");

  // Invoice Form State
  const [invoiceType, setInvoiceType] = useState<"TAX_INVOICE" | "ADVANCE_INVOICE">("TAX_INVOICE");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [issueDate, setIssueDate] = useState(() => getBusinessDateString());
  const [dueDate, setDueDate] = useState(() => {
    return addBusinessCalendarDays(getBusinessDateString(), 30);
  });
  const [paymentArrangement, setPaymentArrangement] = useState<"FULL" | "PARTIAL">("FULL");
  const [expectedAdvance, setExpectedAdvance] = useState(0);
  const [advanceDueDate, setAdvanceDueDate] = useState(() => getBusinessDateString());
  const [advanceReceived, setAdvanceReceived] = useState(false);
  const [advancePaymentMode, setAdvancePaymentMode] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [advancePaymentDate, setAdvancePaymentDate] = useState(() => getBusinessDateString());
  const [advancePaymentReference, setAdvancePaymentReference] = useState("");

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


  // Discounts & Tax
  const [discountType, setDiscountType] = useState<"NONE" | "FLAT" | "PERCENT">("NONE");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [gstMode, setGstMode] = useState<"NONE" | "INTRA_STATE" | "INTER_STATE">("NONE");
  const [gstRatePercent, setGstRatePercent] = useState<number>(18);
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const invoiceRequestKey = useRef<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [previewing, setPreviewing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [createdInvoice, setCreatedInvoice] = useState<InvoiceEntity | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);


  useEffect(() => {
    async function loadMasterData() {
      try {
        const [cusRes, prjRes, settingsRes] = await Promise.all([
          getCustomers(),
          getProjects(),
          getAgencySettings().catch(() => null),
        ]);
        if (settingsRes) {
          setGstRatePercent(settingsRes.defaultGstRate || 18);
          if (settingsRes.gstEnabled === false) setGstMode("NONE");
        }
        setCustomers(cusRes.customers);
        setProjects(prjRes);

        if (draftId) {
          const draft = await getInvoiceById(draftId);
          if (draft && draft.status === "DRAFT") {
            setSelectedCustomerId(draft.customerId);
            setSelectedProjectId(draft.projectId || "");
            setInvoiceType(draft.invoiceType === "ADVANCE_INVOICE" ? "ADVANCE_INVOICE" : "TAX_INVOICE");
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
          if (initialInvoiceType === "ADVANCE_INVOICE") {
            setInvoiceType("ADVANCE_INVOICE");
          }
          if (initialCustomerId) {
            setSelectedCustomerId(initialCustomerId);
          } else if (cusRes.customers.length > 0) {
            setSelectedCustomerId(cusRes.customers[0].id);
          }
          if (initialProjectId) setSelectedProjectId(initialProjectId);
        }
      } finally {
      }
    }
    loadMasterData();
  }, [draftId, initialCustomerId, initialInvoiceType, initialProjectId]);

  useEffect(() => {
    if (!previewExpanded) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewExpanded(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [previewExpanded]);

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

  // Services
  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        description: "",
        timeline: "One-time",
        quantity: 1,
        rate: 0,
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
  const invoiceTotalPaise = Math.round(invoiceTotal * 100);
  const expectedAdvancePaise = Math.round(expectedAdvance * 100);
  useEffect(() => {
    setAdvanceDueDate((current) => current < issueDate ? issueDate : current);
  }, [issueDate]);

  // Advance invoices carry their own advance request.  // Advance invoices carry their own advance request. The generic payment
  // arrangement state is reserved for ordinary tax invoices.
  useEffect(() => {
    if (invoiceType === "ADVANCE_INVOICE") {
      setPaymentArrangement("FULL");
    }
  }, [invoiceType]);

  const handlePreviewInvoice = async () => {
    setPreviewError(null);
    if (!selectedCustomerId) { setPreviewError("Select a customer before previewing the invoice."); return; }
    if (items.some((item) => !item.description.trim() || item.rate < 0 || item.quantity <= 0)) {
      setPreviewError("Each service needs a description, a non-negative rate and a quantity greater than zero.");
      return;
    }
    setPreviewing(true);
    try {
      const response = await fetch("/api/admin/invoices/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomerId, invoiceType, expectedAdvancePaise, advanceDueDate, issueDate, dueDate, gstEnabled: gstMode !== "NONE",
          gstType: gstMode === "INTER_STATE" ? "INTER_STATE" : "INTRA_STATE", gstRatePercent,
          discountType: discountType === "FLAT" ? "FLAT_RUPEE" : discountType === "PERCENT" ? "PERCENTAGE" : "NONE",
          discountValue, notes,
          items: items.map((item) => ({
            description: item.description, ratePaise: Math.round(item.rate * 100), quantity: item.quantity,
            discountType: item.discountType || "NONE", discountValue: item.discountValue || 0,
          })),
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Invoice preview could not be generated.");
      }
      const nextPreviewUrl = URL.createObjectURL(await response.blob());
      setPreviewUrl((current) => { if (current) URL.revokeObjectURL(current); return nextPreviewUrl; });
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : "Invoice preview could not be generated.");
    } finally { setPreviewing(false); }
  };

  const handleSave = async (status: "DRAFT" | "ISSUED") => {
    if (submitLock.current) return;
    setErrorMessage(null);
    if (!selectedCustomerId) {
      setErrorMessage("Please select a customer for this invoice.");
      return;
    }
    if (items.length === 0 || items.some((item) => !item.description.trim() || item.rate <= 0 || item.quantity <= 0)) {
      setErrorMessage("Add at least one service with a description, positive rate and quantity.");
      return;
    }
    if (status === "ISSUED") {
      const isAdvanceInvoice = invoiceType === "ADVANCE_INVOICE";
      const selectedArrangement = isAdvanceInvoice ? "PARTIAL" : paymentArrangement;
      if ((isAdvanceInvoice || selectedArrangement === "PARTIAL") && (expectedAdvancePaise <= 0 || expectedAdvancePaise >= invoiceTotalPaise)) {
        setErrorMessage("Enter an expected partial payment that is less than the invoice total.");
        return;
      }
      if (selectedArrangement !== "FULL" && expectedAdvancePaise >= invoiceTotalPaise) {
        setErrorMessage("The expected advance must be less than the invoice total.");
        return;
      }
      if ((isAdvanceInvoice || selectedArrangement !== "FULL") && advanceDueDate < issueDate) {
        setErrorMessage("The advance due date cannot be before the invoice date.");
        return;
      }
      if (advanceReceived && expectedAdvancePaise > 0 && (!advancePaymentMode || !advancePaymentDate)) {
        setErrorMessage("Choose the payment method and date for the advance received.");
        return;
      }
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      const division = selectedCustomer?.businessDivisions?.[0] || "WEB_DEV";

      const payload = {
        idempotencyKey: invoiceRequestKey.current || (invoiceRequestKey.current = crypto.randomUUID()),
        customerId: selectedCustomerId,
        projectId: selectedProjectId || undefined,
        businessDivision: division,
        invoiceType,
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
        isDraft: status === "DRAFT",
        notes,
        ...(status === "ISSUED" ? {
          paymentSchedule: {
            arrangement: invoiceType === "ADVANCE_INVOICE" ? "PARTIAL" : paymentArrangement,
            advanceAmountPaise: invoiceType === "ADVANCE_INVOICE" || paymentArrangement !== "FULL" ? expectedAdvancePaise : 0,
            advanceDueDate,
            advanceReceived: advanceReceived && expectedAdvancePaise > 0,
            advancePaymentMode,
            advancePaymentDate,
            advancePaymentReference,
            instalments: [],
          },
        } : {}),
      };

      const created =
        draftId && status === "DRAFT"
          ? await updateDraftInvoice(draftId, payload)
          : await createInvoice(payload);

      if (created) {
        if (Object.keys(customFields).length > 0) {
          await saveCustomFieldValues("BILLING", created.id, customFields);
        }
        if (status === "ISSUED") setCreatedInvoice(created);
        else router.push(returnTo === "credit-emi" ? "/admin/finance/credit-emi" : "/admin/finance/invoices");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save invoice.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
      submitLock.current = false;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header & Breadcrumb Bar matching Reference Wireframe */}
      <div className="flex flex-col gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            href={returnTo === "credit-emi" ? "/admin/finance/credit-emi" : "/admin/finance/invoices"}
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#124BFF]"
            title={returnTo === "credit-emi" ? "Back to EMI" : "Back to invoices"}
            aria-label={returnTo === "credit-emi" ? "Back to EMI" : "Back to invoices"}
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <div className="text-xs text-slate-400 font-medium">
              Finance / Billing / <span className="font-bold text-slate-800">New Invoice</span>
            </div>
            <h1 className="text-xl font-black text-[#0B1F40] tracking-tight">Invoice Workspace</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" disabled={previewing || isSubmitting} onClick={handlePreviewInvoice} className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-all cursor-pointer disabled:opacity-60">
                {previewing ? "Preparing preview..." : "Preview invoice"}
              </button>
              <Link href="/admin/finance/invoice-profile" className="px-3 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors">
                Company payment details
              </Link>
            </div>
          </div>
        </div>

        {/* Existing drafts stay editable; new invoices are issued directly. */}
        <div className="flex items-center gap-3">
          {draftId && <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSave("DRAFT")}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-all shadow-xs cursor-pointer disabled:opacity-60"
          >
            Save Changes
          </button>}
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
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)]">
        {/* Invoice details and services */}
        <div className="min-w-0 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-6">
          <div>
            <h2 className="text-xl font-black text-[#0B1F40] tracking-tight mb-4">
              Create invoice
            </h2>

            {/* Billing Type Selector Pills */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100/80 rounded-xl">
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
                onClick={() => {
                  setInvoiceType("ADVANCE_INVOICE");
                  setPaymentArrangement("FULL");
                  setExpectedAdvance(0);
                  setAdvanceReceived(false);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  invoiceType === "ADVANCE_INVOICE"
                    ? "bg-white text-[#124BFF] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Advance Invoice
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
                Project (optional)
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white mb-1.5"
              >
                <option value="">No project</option>
                {customerProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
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

          {/* Direct service entry */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Services</h3>
              <button type="button" onClick={handleAddItem} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#124BFF]">
                <Plus size={14} /> Add Service
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200/90">
              <table className="w-full min-w-[620px] text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Service description</th>
                    <th className="py-2.5 px-2">Quantity</th>
                    <th className="py-2.5 px-2 w-24">Rate (₹)</th>
                    <th className="py-2.5 px-3 w-24 text-right">Amount</th>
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
                        </div>
                      </td>
                      <td className="p-2">
                        <NumericInput
                          min="1"
                          integerOnly
                          value={item.quantity}
                          onValueChange={(value) => handleItemChange(item.id, "quantity", value)}
                          aria-label={`Quantity for ${item.description || "service item"}`}
                          className="admin-field--compact h-10 w-16 px-2 text-right rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#124BFF]"
                        />
                      </td>
                      <td className="p-2">
                        <NumericInput
                          min="0"
                          value={item.rate}
                          onValueChange={(value) => handleItemChange(item.id, "rate", value)}
                          aria-label={`Rate for ${item.description || "service item"}`}
                          className="admin-field--medium h-10 w-36 px-2 rounded-lg border border-slate-200 text-xs text-slate-800 font-mono text-right focus:outline-none focus:border-[#124BFF]"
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

          </div>

          {/* Summary Breakdown Inputs */}
          <div className="pt-4 border-t border-slate-100 space-y-3 text-xs">
            <div className="flex justify-between items-center text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-bold text-slate-800">
                ₹{subtotal.toLocaleString("en-IN")}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(110px,1fr)_auto] sm:items-center">
              <span className="text-slate-600">Discount</span>
              <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as "NONE" | "FLAT" | "PERCENT")}
                  className="h-8 max-w-full px-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
                >
                  <option value="NONE">No discount</option>
                  <option value="FLAT">Flat ₹</option>
                  <option value="PERCENT">Percent %</option>
                </select>
                {discountType !== "NONE" && (
                  <NumericInput
                    min="0"
                    value={discountValue}
                    onValueChange={setDiscountValue}
                    placeholder="Value"
                    className="admin-field--small h-10 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
                  />
                )}
                <span className="font-mono font-bold text-slate-800 w-24 shrink-0 text-right">
                  {discount > 0 ? `-₹${discount.toLocaleString("en-IN")}` : "₹0"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(110px,1fr)_auto] sm:items-center">
              <span className="text-slate-600">GST ({gstMode === "NONE" ? 0 : gstRatePercent}%)</span>
              <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
                <select
                  value={gstMode}
                  onChange={(e) => setGstMode(e.target.value as "NONE" | "INTRA_STATE" | "INTER_STATE")}
                  className="h-8 w-full min-w-0 max-w-full px-2 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white sm:w-auto"
                >
                  <option value="NONE">Not applied</option>
                  <option value="INTRA_STATE">Intra-state (CGST + SGST)</option>
                  <option value="INTER_STATE">Inter-state (IGST)</option>
                </select>
                {gstMode !== "NONE" && (
                  <NumericInput
                    min={0}
                    max={28}
                    step={0.5}
                    value={gstRatePercent}
                    onValueChange={setGstRatePercent}
                    aria-label="GST rate percent"
                    className="admin-field--compact h-10 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
                  />
                )}
                <span className="font-mono font-bold text-slate-800 w-24 shrink-0 text-right">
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

          </div>

          <DynamicCustomFields
            targetModule="BILLING"
            entityId={draftId || undefined}
            values={customFields}
            onChange={setCustomFields}
          />

          {invoiceType === "TAX_INVOICE" ? (
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4" aria-labelledby="payment-arrangement-title">
            <div>
              <h3 id="payment-arrangement-title" className="text-sm font-bold text-slate-900">Payment arrangement</h3>
              <p className="mt-1 text-xs text-slate-600">The invoice remains the single obligation. A schedule does not count as money received.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([
                ["FULL", "Full payment"],
                ["PARTIAL", "Partial payment"],
              ] as const).map(([value, label]) => (
                <label key={value} className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${paymentArrangement === value ? "border-[#124BFF] bg-blue-50 text-[#124BFF]" : "border-slate-200 bg-white text-slate-700"}`}>
                  <input type="radio" name="payment-arrangement" value={value} checked={paymentArrangement === value} onChange={() => setPaymentArrangement(value)} />
                  {label}
                </label>
              ))}
            </div>

            {paymentArrangement === "FULL" && invoiceTotalPaise > 0 && (
              <div className="rounded-lg bg-white px-3 py-2.5 text-xs text-slate-600">
                The full invoice balance of <strong className="text-slate-900">{formatIndianRupees(invoiceTotal)}</strong> is due by {formatDocumentDate(dueDate)}.
              </div>
            )}
            {paymentArrangement === "FULL" && invoiceTotalPaise <= 0 && (
              <div className="rounded-lg bg-white px-3 py-2.5 text-xs text-slate-600">Enter a service amount to see the payment due summary.</div>
            )}

            {paymentArrangement !== "FULL" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                    Expected initial advance (₹)
                    <NumericInput min="0" value={expectedAdvance} onValueChange={(value) => { setExpectedAdvance(value); setAdvanceReceived(false); }} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-normal" />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                    Advance due date
                    <input type="date" min={issueDate} value={advanceDueDate} onChange={(event) => setAdvanceDueDate(event.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-normal" />
                  </label>
                </div>
                <div className="flex items-start gap-2 rounded-lg bg-white p-3">
                  <input id="advance-received" type="checkbox" checked={advanceReceived} disabled={expectedAdvancePaise <= 0} onChange={(event) => setAdvanceReceived(event.target.checked)} className="mt-0.5" />
                  <label htmlFor="advance-received" className="text-xs text-slate-700">
                    <span className="font-semibold">Confirm this advance was actually received</span>
                    <span className="mt-0.5 block text-slate-600">Only select this after you have received {formatIndianRupees(expectedAdvance)}. Selecting it records one payment and updates the original invoice balance.</span>
                  </label>
                </div>
                {advanceReceived && expectedAdvancePaise > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1.5 text-xs font-semibold text-slate-700">Payment method<select value={advancePaymentMode} onChange={(event) => setAdvancePaymentMode(event.target.value as "BANK_TRANSFER" | "CASH")} className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal"><option value="BANK_TRANSFER">Bank Transfer / UPI</option><option value="CASH">Cash</option></select></label>
                    <label className="space-y-1.5 text-xs font-semibold text-slate-700">Received date<input type="date" value={advancePaymentDate} onChange={(event) => setAdvancePaymentDate(event.target.value)} className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" /></label>
                    <label className="space-y-1.5 text-xs font-semibold text-slate-700">Reference (optional)<input value={advancePaymentReference} onChange={(event) => setAdvancePaymentReference(event.target.value)} maxLength={200} placeholder="UPI / bank reference" className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" /></label>
                  </div>
                )}
              </div>
            )}

            {paymentArrangement === "PARTIAL" && (
              <div className="rounded-lg bg-white px-3 py-2.5 text-xs text-slate-600">
                Remaining balance <strong className="text-slate-900">{formatIndianRupees(Math.max(0, invoiceTotalPaise - expectedAdvancePaise) / 100)}</strong> remains due on the invoice due date, {formatDocumentDate(dueDate)}.
              </div>
            )}


          </section>
          ) : (
            <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5 space-y-4" aria-labelledby="advance-request-title">
              <div>
                <h3 id="advance-request-title" className="text-sm font-bold text-slate-900">Advance request</h3>
                <p className="mt-1 text-xs text-slate-600">Set the advance requested against this service value. It is not recorded as received unless you confirm an actual payment.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                  Expected advance (₹)
                  <NumericInput min="0" value={expectedAdvance} onValueChange={(value) => { setExpectedAdvance(value); setAdvanceReceived(false); }} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-normal" />
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                  Advance due date
                  <input type="date" min={issueDate} value={advanceDueDate} onChange={(event) => setAdvanceDueDate(event.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-normal" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg bg-white p-3 text-xs">
                <div><span className="block text-slate-500">Service value</span><strong className="mt-1 block text-slate-900">{formatIndianRupees(invoiceTotal)}</strong></div>
                <div><span className="block text-slate-500">Expected advance</span><strong className="mt-1 block text-slate-900">{formatIndianRupees(expectedAdvance)}</strong></div>
                <div><span className="block text-slate-500">Remaining after advance</span><strong className="mt-1 block text-slate-900">{formatIndianRupees(Math.max(0, invoiceTotalPaise - expectedAdvancePaise) / 100)}</strong></div>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-white p-3">
                <input id="advance-received" type="checkbox" checked={advanceReceived} disabled={expectedAdvancePaise <= 0} onChange={(event) => setAdvanceReceived(event.target.checked)} className="mt-0.5" />
                <label htmlFor="advance-received" className="text-xs text-slate-700">
                  <span className="font-semibold">Confirm this advance was actually received</span>
                  <span className="mt-0.5 block text-slate-600">Only select this after receiving {formatIndianRupees(expectedAdvance)}. This records the payment against the invoice.</span>
                </label>
              </div>
              {advanceReceived && expectedAdvancePaise > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">Payment method<select value={advancePaymentMode} onChange={(event) => setAdvancePaymentMode(event.target.value as "BANK_TRANSFER" | "CASH")} className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal"><option value="BANK_TRANSFER">Bank Transfer / UPI</option><option value="CASH">Cash</option></select></label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">Received date<input type="date" value={advancePaymentDate} onChange={(event) => setAdvancePaymentDate(event.target.value)} className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" /></label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">Reference (optional)<input value={advancePaymentReference} onChange={(event) => setAdvancePaymentReference(event.target.value)} maxLength={200} placeholder="UPI / bank reference" className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" /></label>
                </div>
              )}
            </section>
          )}
        </div>

        <div className={previewExpanded ? "fixed inset-0 z-[90] flex flex-col bg-slate-950/80 p-3 sm:p-6" : "min-w-0 space-y-3"}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">Invoice preview</h2>
            <div className="flex items-center gap-2">
              <button type="button" disabled={previewing || isSubmitting} onClick={handlePreviewInvoice} className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 disabled:opacity-60">{previewing ? "Preparing…" : "Refresh preview"}</button>
              <button type="button" onClick={() => setPreviewExpanded((value) => !value)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800" aria-label={previewExpanded ? "Close expanded invoice preview" : "Expand invoice preview"}>{previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{previewExpanded ? "Close" : "Expand"}</button>
            </div>
          </div>
          {previewError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">{previewError}</p>}
          <div className={previewExpanded ? "min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-300 bg-white" : "h-[min(75vh,900px)] min-h-[560px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"}>
            {previewUrl ? <iframe title="Generated invoice PDF preview" src={`${previewUrl}#view=FitH`} className="h-full w-full" /> : <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"><p className="text-sm font-semibold text-slate-800">Preview uses the generated invoice document.</p><button type="button" disabled={previewing} onClick={handlePreviewInvoice} className="h-10 rounded-lg bg-[#17212b] px-4 text-sm font-semibold text-white disabled:opacity-60">{previewing ? "Preparing…" : "Generate preview"}</button></div>}
          </div>
        </div>
      </div>
      {createdInvoice && (() => {
        const customer = customers.find((entry) => entry.id === createdInvoice.customerId);
        return <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/45 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="invoice-created-title" className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-4 text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700"><FileCheck size={25} /></div>
              <h2 id="invoice-created-title" className="text-xl font-bold text-[#17212b]">Invoice created successfully</h2>
              <p className="mt-1 text-sm text-slate-600">Your invoice is ready to view, download or share.</p>
            </div>
            <dl className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Invoice number</dt><dd className="font-semibold text-slate-900">{createdInvoice.invoiceNumber}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Customer</dt><dd className="text-right font-semibold text-slate-900">{customer?.companyName || createdInvoice.customerName}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Invoice date</dt><dd className="font-semibold text-slate-900">{formatDocumentDate(createdInvoice.issueDate)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-3"><dt className="text-slate-600">Total invoice value</dt><dd className="text-lg font-bold text-[#17212b]">{formatIndianRupees(createdInvoice.totalPaise / 100)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Payment status</dt><dd className="font-semibold text-slate-900">{createdInvoice.status === "PAID" ? "Fully paid" : createdInvoice.paidPaise > 0 ? "Partially paid" : "Unpaid"}</dd></div>
            </dl>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a href={`/api/admin/invoices/${encodeURIComponent(createdInvoice.id)}/pdf`} download={`Invoice-${createdInvoice.invoiceNumber}.pdf`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Download size={16} /> Download PDF</a>
              <a href={`/api/admin/invoices/${encodeURIComponent(createdInvoice.id)}/pdf`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Receipt size={16} /> View Invoice</a>
              <div className="sm:col-span-2"><InvoiceShareButton invoiceId={createdInvoice.id} customerName={customer?.companyName || createdInvoice.customerName || "Customer"} customerPhone={customer?.phone} invoiceNumber={createdInvoice.invoiceNumber} amountPaise={createdInvoice.totalPaise} balancePaise={createdInvoice.balancePaise} status={createdInvoice.status} description={createdInvoice.items.map((item) => item.description).filter(Boolean).slice(0, 2).join(", ")} issueDate={createdInvoice.issueDate} /></div>
            </div>
            <p className="mt-3 text-center text-xs leading-5 text-slate-600">WhatsApp opens with a secure invoice viewing and download link. Review the message and send it when ready.</p>
            <button type="button" onClick={() => router.push("/admin/finance/invoices")} className="mt-4 w-full text-sm font-semibold text-slate-500 hover:text-slate-900">Return to Billing &amp; Invoices</button>
          </section>
        </div>;
      })()}
    </div>
  );
}
