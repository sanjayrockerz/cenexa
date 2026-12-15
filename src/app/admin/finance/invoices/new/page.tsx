"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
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
import { CustomerEntity, ProjectEntity, InvoiceEntity, AgencySettingsEntity } from "@/types/admin";
import { getCustomers } from "@/lib/data/customers";
import { getProjects } from "@/lib/data/projects";
import { getAgencySettings } from "@/lib/data/settings";
import { createInvoice, getInvoiceById, updateDraftInvoice } from "@/lib/data/invoices";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { numberToIndianRupeesWords, formatIndianRupees } from "@/lib/utils/currency";
import { buildWhatsAppUrl, invoiceWhatsAppMessage } from "@/lib/admin-controls/whatsapp";
import { addCalendarMonths, buildInvoiceInstalmentSchedule, validateInvoiceInstalmentSchedule, type InvoiceInstalmentDraft } from "@/lib/admin-controls/invoice-payment-schedule";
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
  const [companySettings, setCompanySettings] = useState<AgencySettingsEntity | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");

  // Invoice Form State
  const [invoiceType, setInvoiceType] = useState<"TAX_INVOICE" | "ADVANCE_INVOICE">("TAX_INVOICE");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [issueDate, setIssueDate] = useState(() => getBusinessDateString());
  const [dueDate, setDueDate] = useState(() => {
    return addBusinessCalendarDays(getBusinessDateString(), 30);
  });
  const [paymentArrangement, setPaymentArrangement] = useState<"FULL" | "PARTIAL" | "INSTALMENTS">("FULL");
  const [expectedAdvance, setExpectedAdvance] = useState(0);
  const [advanceDueDate, setAdvanceDueDate] = useState(() => getBusinessDateString());
  const [advanceReceived, setAdvanceReceived] = useState(false);
  const [advancePaymentMode, setAdvancePaymentMode] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [advancePaymentDate, setAdvancePaymentDate] = useState(() => getBusinessDateString());
  const [advancePaymentReference, setAdvancePaymentReference] = useState("");
  const [instalmentCount, setInstalmentCount] = useState(3);
  const [firstInstalmentDate, setFirstInstalmentDate] = useState(() => addCalendarMonths(getBusinessDateString(), 1));
  const [instalments, setInstalments] = useState<InvoiceInstalmentDraft[]>([]);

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
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [createdInvoice, setCreatedInvoice] = useState<InvoiceEntity | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const previewViewportRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);

  useEffect(() => {
    async function loadMasterData() {
      try {
        const [cusRes, prjRes, settingsRes] = await Promise.all([
          getCustomers(),
          getProjects(),
          getAgencySettings().catch(() => null),
        ]);
        if (settingsRes) {
          setCompanySettings(settingsRes);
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
    const node = previewViewportRef.current;
    if (!node) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setPreviewScale(Math.min(1, width / 794, height / 1123));
    });
    resize.observe(node);
    return () => resize.disconnect();
  }, []);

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
  const hasConfiguredBankDetails = Boolean(companySettings?.bankName || companySettings?.accountNumber || companySettings?.ifscCode || companySettings?.upiId);
  // Clearly fictional values exist only in this unissued in-page preview. The
  // issuance action and PDF snapshot continue to use saved company settings.
  const previewBankDetails = hasConfiguredBankDetails ? companySettings : {
    bankAccountHolder: "SAMPLE ACCOUNT HOLDER",
    bankName: "SAMPLE BANK · NOT FOR PAYMENT",
    accountNumber: "000000000000",
    ifscCode: "SAMP0000000",
    upiId: "sample@invalid",
  };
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
  const remainingScheduledPaise = invoiceTotalPaise - expectedAdvancePaise;

  useEffect(() => {
    if (paymentArrangement !== "INSTALMENTS") {
      setInstalments([]);
      return;
    }
    try {
      setInstalments(buildInvoiceInstalmentSchedule(invoiceTotalPaise, expectedAdvancePaise, instalmentCount, firstInstalmentDate));
    } catch {
      setInstalments([]);
    }
  }, [paymentArrangement, invoiceTotalPaise, expectedAdvancePaise, instalmentCount, firstInstalmentDate]);

  useEffect(() => {
    setAdvanceDueDate((current) => current < issueDate ? issueDate : current);
    setFirstInstalmentDate((current) => current < issueDate ? addCalendarMonths(issueDate, 1) : current);
  }, [issueDate]);

  const instalmentScheduleError = paymentArrangement === "INSTALMENTS"
    ? validateInvoiceInstalmentSchedule(remainingScheduledPaise, instalments)
    : null;

  // Advance invoices carry their own advance request. The generic payment
  // arrangement state is reserved for ordinary tax invoices.
  useEffect(() => {
    if (invoiceType === "ADVANCE_INVOICE") {
      setPaymentArrangement("FULL");
      setInstalments([]);
    }
  }, [invoiceType]);

  const handlePreviewInvoice = async () => {
    setPreviewError(null);
    if (!selectedCustomerId) { setPreviewError("Select a customer before previewing the invoice."); return; }
    if (items.some((item) => !item.description.trim() || item.rate < 0 || item.quantity <= 0)) {
      setPreviewError("Each service needs a description, a non-negative rate and a quantity greater than zero.");
      return;
    }
    const previewTab = window.open("about:blank", "_blank");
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
      const previewUrl = URL.createObjectURL(await response.blob());
      if (previewTab) previewTab.location.href = previewUrl;
      else {
        const download = document.createElement("a");
        download.href = previewUrl;
        download.download = "Invoice-Draft-Preview.pdf";
        download.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(previewUrl), 60_000);
    } catch (error) {
      previewTab?.close();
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
      if (!isAdvanceInvoice && selectedArrangement === "INSTALMENTS" && instalmentScheduleError) {
        setErrorMessage(instalmentScheduleError);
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
            instalments: invoiceType !== "ADVANCE_INVOICE" && paymentArrangement === "INSTALMENTS" ? instalments : [],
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
                  setInstalments([]);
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
            </div>

            <div className="border border-slate-200/90 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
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
                          className="w-full h-8 px-2 text-center rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#124BFF]"
                        />
                      </td>
                      <td className="p-2">
                        <NumericInput
                          min="0"
                          value={item.rate}
                          onValueChange={(value) => handleItemChange(item.id, "rate", value)}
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
              <Plus size={14} /> Add Service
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
                    className="w-20 h-8 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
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
                    className="w-16 h-8 px-2 rounded-lg border border-slate-200 text-xs text-right font-mono"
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
                ["INSTALMENTS", "EMI / Instalment payments"],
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

            {paymentArrangement === "INSTALMENTS" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg bg-white p-3">
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">Number of remaining instalments<NumericInput min="2" max="36" integerOnly value={instalmentCount} onValueChange={(value) => setInstalmentCount(Math.max(2, Math.min(36, Math.floor(value || 2))))} className="block h-10 w-36 rounded-lg border border-slate-200 px-3 text-sm font-normal" /></label>
                  <label className="space-y-1.5 text-xs font-semibold text-slate-700">First instalment date<input type="date" min={issueDate} value={firstInstalmentDate} onChange={(event) => setFirstInstalmentDate(event.target.value)} className="block h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal" /></label>
                  <p className="text-xs text-slate-600">Remaining scheduled amount: <strong className="text-slate-900">{formatIndianRupees(Math.max(0, remainingScheduledPaise) / 100)}</strong></p>
                </div>
                <div className="space-y-2">
                  {instalments.map((instalment, index) => (
                    <div key={index} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">#{index + 1}</span>
                      <label className="sr-only" htmlFor={`invoice-instalment-${index}-date`}>Instalment {index + 1} due date</label>
                      <input id={`invoice-instalment-${index}-date`} type="date" min={index ? instalments[index - 1]?.dueDate : issueDate} value={instalment.dueDate} onChange={(event) => setInstalments((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, dueDate: event.target.value } : row))} className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-xs" />
                      <label className="sr-only" htmlFor={`invoice-instalment-${index}-amount`}>Instalment {index + 1} amount</label>
                      <NumericInput id={`invoice-instalment-${index}-amount`} min="0.01" value={instalment.amountPaise / 100} onValueChange={(value) => setInstalments((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, amountPaise: Math.round(value * 100) } : row))} className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs" />
                    </div>
                  ))}
                </div>
                {instalmentScheduleError ? <p role="alert" className="text-xs font-medium text-rose-700">{instalmentScheduleError}</p> : <p className="text-xs text-emerald-700">Schedule reconciles exactly to the remaining invoice balance.</p>}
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

        {/* Right Column: Real-Time Live Invoice Preview matching media_1795795168921_0427baed.png */}
        <div className={previewExpanded ? "fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-slate-950/70 p-3 sm:p-6" : "min-w-0 space-y-3"}>
          <div className="flex w-full max-w-[560px] items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1">Live invoice preview</div>
            <button type="button" onClick={() => setPreviewExpanded((value) => !value)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#124BFF]" aria-label={previewExpanded ? "Close expanded invoice preview" : "Expand invoice preview"}>
              {previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{previewExpanded ? "Close preview" : "Expand preview"}
            </button>
          </div>
          {!hasConfiguredBankDetails && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900">Sample bank values are shown in this unissued preview only. Invoice issuance remains available. Customer documents use saved company details and omit bank details until the owner configures them.</p>
          )}

          {/* High-Fidelity A4 Document Card */}
          <div ref={previewViewportRef} className={`relative mx-auto w-full ${previewExpanded ? "max-w-full" : "max-w-[560px]"} overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm`} style={{ aspectRatio: "210 / 297", height: previewExpanded ? "calc(100vh - 96px)" : undefined, width: previewExpanded ? "auto" : undefined }}>
          <div className="absolute left-0 top-0 box-border flex flex-col gap-4 bg-white p-10 text-slate-800 font-sans text-[12px]" style={{ width: 794, height: 1123, transform: `scale(${previewScale})`, transformOrigin: "top left" }}>
            <div className="border border-slate-300">
              <div className="relative border-b border-slate-300 px-5 py-3 text-center">
                <h3 className="text-[19px] font-bold tracking-[.12em] text-[#124BFF]">{invoiceType === "ADVANCE_INVOICE" ? "ADVANCE DOCUMENT" : gstMode !== "NONE" ? "TAX INVOICE" : "INVOICE"}</h3>
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[9px] uppercase font-bold text-slate-500">Unissued preview</span>
              </div>
              <div className="grid grid-cols-[1.5fr_1fr]">
              <div className="flex min-w-0 items-start gap-4 border-r border-slate-300 p-4">
                <Image src="/images/cenexa-horizontal.png" alt="Cenexa Systems" width={2300} height={560} className="mt-1 h-auto w-28 shrink-0 object-contain" priority />
                <div className="min-w-0 break-words text-[10px] leading-5 text-slate-600 [overflow-wrap:anywhere]">
                  <strong className="block whitespace-normal break-words text-[14px] leading-5 text-[#17212b]">{companySettings?.legalName || companySettings?.companyName || "Cenexa Systems"}</strong>
                  {companySettings?.gstin ? <span className="block">GSTIN: {companySettings.gstin}</span> : <span className="block text-amber-700">GSTIN not configured · preview only</span>}
                  {companySettings?.address ? <span className="block">{companySettings.address}</span> : <span className="block text-amber-700">Registered address not configured · preview only</span>}
                  {companySettings?.phone && <span className="block">Mobile: {companySettings.phone}</span>}
                  <span className="block">Email: {companySettings?.email || "cenexasystems@gmail.com"}</span>
                </div>
              </div>
              <div className="space-y-3 p-4 text-[10px]">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Invoice number</span><span className="font-semibold text-right">Assigned on issue</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Invoice date</span><span className="font-semibold">{formatDocumentDate(issueDate)}</span></div>
                {gstMode !== "NONE" && selectedCustomer?.gstin && <div className="flex justify-between gap-3"><span className="text-slate-500">Place of supply</span><span className="font-semibold text-right">Tamil Nadu</span></div>}
                {invoiceType === "ADVANCE_INVOICE" && <div className="flex justify-between gap-3"><span className="text-slate-500">Advance due</span><span className="font-semibold">{formatDocumentDate(advanceDueDate)}</span></div>}
              </div>
              </div>
              <div className="border-t border-slate-300 p-4 text-[11px] [overflow-wrap:anywhere]">
                  <span className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Customer details</span>
                  <strong className="text-xs font-bold text-slate-900 block">{selectedCustomer?.companyName || "Select a customer"}</strong>
                  {selectedCustomer?.contactPerson && <span className="text-slate-600 block">{selectedCustomer.contactPerson}</span>}
                  {selectedCustomer?.billingAddress && <span className="text-slate-600 block">{selectedCustomer.billingAddress}</span>}
                  {selectedCustomer?.phone && <span className="text-slate-600 block">Mobile: {selectedCustomer.phone}</span>}
                  {selectedCustomer?.gstin && <span className="text-slate-600 block">GSTIN: {selectedCustomer.gstin}</span>}
              </div>
            </div>

            <div className="flex min-h-[260px] flex-1 flex-col overflow-hidden border border-slate-300">
              <table className="h-full w-full flex-1 table-fixed text-[11px] text-left">
                <thead className="bg-[#E5EDFF] text-[#17212b] font-semibold">
                  <tr>
                    <th className="w-[5%] border-r border-slate-300 py-2 px-2 text-center">#</th>
                    <th className="w-[50%] border-r border-slate-300 py-2 px-3">Service Description</th>
                    <th className="w-[19%] border-r border-slate-300 py-2 px-2 text-right">Rate</th>
                    <th className="w-[9%] border-r border-slate-300 py-2 px-2 text-center">Qty</th>
                    <th className="w-[17%] py-2 px-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="align-top border-r border-slate-200 py-2 px-2 text-center text-slate-700">{idx + 1}</td>
                      <td className="align-top border-r border-slate-200 py-2 px-3 text-slate-700">{item.description || "Service description"}</td>
                      <td className="align-top border-r border-slate-200 py-2 px-2 text-right font-mono text-slate-700">{formatIndianRupees(item.rate)}</td>
                      <td className="align-top border-r border-slate-200 py-2 px-2 text-center text-slate-700">{item.quantity}</td>
                      <td className="align-top py-2 px-2 text-right font-mono font-bold text-slate-800">{formatIndianRupees(getLineNet(item))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary Block */}
            <div className="ml-auto w-full max-w-xs space-y-1.5 border border-slate-300 p-3 text-[11px]">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono">{formatIndianRupees(subtotal)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Discount</span><span className="font-mono">{discount > 0 ? `-${formatIndianRupees(discount)}` : formatIndianRupees(0)}</span></div>
              {gstMode !== "NONE" && <>
                <div className="flex justify-between text-slate-600"><span>{gstMode === "INTER_STATE" ? `IGST (${gstRatePercent}%)` : `CGST (${gstRatePercent / 2}%)`}</span><span className="font-mono">{formatIndianRupees(gstMode === "INTER_STATE" ? gstAmount : Math.floor(gstAmount / 2))}</span></div>
                {gstMode === "INTRA_STATE" && <div className="flex justify-between text-slate-600"><span>SGST ({gstRatePercent / 2}%)</span><span className="font-mono">{formatIndianRupees(gstAmount - Math.floor(gstAmount / 2))}</span></div>}
              </>}
              {invoiceType === "ADVANCE_INVOICE" && <>
                <div className="flex justify-between text-slate-600"><span>Advance requested</span><span className="font-mono">{formatIndianRupees(expectedAdvance)}</span></div>
                <div className="flex justify-between text-slate-600"><span>Remaining after advance</span><span className="font-mono">{formatIndianRupees(Math.max(0, invoiceTotalPaise - expectedAdvancePaise) / 100)}</span></div>
              </>}
              <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-[#17212b]"><span>Total</span><span className="font-mono text-[#124BFF]">{formatIndianRupees(invoiceTotal)}</span></div>
            </div>

            <div className="border border-slate-300 px-3 py-2 text-[10px] text-slate-700"><strong>Total amount (in words):</strong> INR {numberToIndianRupeesWords(invoiceTotal)}</div>

            {/* Payment Details & Signatory */}
            {previewBankDetails?.bankName || previewBankDetails?.accountNumber || previewBankDetails?.upiId ? <div className="grid grid-cols-2 border border-slate-300 text-[10px] text-slate-600">
              <div className="space-y-1 border-r border-slate-300 p-3">
                <strong className="block text-[11px] text-slate-800">Bank details{!hasConfiguredBankDetails ? " · SAMPLE PREVIEW ONLY" : ""}</strong>
                {previewBankDetails?.bankAccountHolder && <p>Account name: {previewBankDetails.bankAccountHolder}</p>}
                {previewBankDetails?.bankName && <p>Bank: {previewBankDetails.bankName}</p>}
                {previewBankDetails?.accountNumber && <p>Account number: {previewBankDetails.accountNumber}</p>}
                {previewBankDetails?.ifscCode && <p>IFSC: {previewBankDetails.ifscCode}</p>}
                {previewBankDetails?.upiId && <p>UPI ID: {previewBankDetails.upiId}</p>}
              </div>
              <div className="flex min-h-24 flex-col justify-between p-3">
                <strong className="text-[11px] text-slate-800">For {companySettings?.legalName || companySettings?.companyName}</strong>
                <span className="self-end">Authorised Signatory</span>
              </div>
            </div> : null}

            <div className="grid min-h-24 grid-cols-2 border border-slate-300 text-[10px] text-slate-600">
              <div className="space-y-1 border-r border-slate-300 p-3">
                <strong className="block text-[11px] text-slate-800">Payment Details</strong>
                <p>Arrangement: {paymentArrangement === "FULL" ? "Full payment" : paymentArrangement === "PARTIAL" ? "Partial payment" : "Instalments"}</p>
                <p>Amount received: {formatIndianRupees(0)}</p>
                <p>Status: Unpaid</p>
              </div>
              <div className="space-y-1 p-3">
                <strong className="block text-[11px] text-slate-800">Terms and Conditions</strong>
                <p className="whitespace-pre-wrap">{notes.trim() || "Thank you for choosing Cenexa Systems."}</p>
              </div>
            </div>

            {/* Footer */}
            {previewError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">{previewError}</p>}
            {previewError && <button type="button" onClick={handlePreviewInvoice} className="text-xs font-semibold text-[#124BFF]">Retry preview</button>}
            <div className="border-t border-slate-300 pt-2 text-center text-[10px] text-slate-500">
              {notes || "Thank you for choosing Cenexa Systems."}
            </div>

          </div>
          </div>
        </div>
      </div>
      {createdInvoice && (() => {
        const customer = customers.find((entry) => entry.id === createdInvoice.customerId);
        const whatsapp = buildWhatsAppUrl(customer?.phone, invoiceWhatsAppMessage({
          customerName: customer?.companyName || createdInvoice.customerName || "Customer",
          invoiceNumber: createdInvoice.invoiceNumber,
          amountPaise: createdInvoice.totalPaise,
          balancePaise: createdInvoice.balancePaise,
          status: createdInvoice.status,
          description: createdInvoice.items.map((item) => item.description).filter(Boolean).slice(0, 2).join(", "),
          issueDate: createdInvoice.issueDate,
        }));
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
              {whatsapp ? <a href={whatsapp} target="_blank" rel="noreferrer" className="sm:col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700">Send via WhatsApp</a> : <p role="status" className="sm:col-span-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">A valid customer WhatsApp number is not available. Update the customer contact to share the invoice.</p>}
            </div>
            {whatsapp && <p className="mt-3 text-center text-xs leading-5 text-slate-600">WhatsApp click-to-chat cannot attach a PDF. Download the invoice above, then attach it in WhatsApp before sending.</p>}
            <button type="button" onClick={() => router.push("/admin/finance/invoices")} className="mt-4 w-full text-sm font-semibold text-slate-500 hover:text-slate-900">Return to Billing &amp; Invoices</button>
          </section>
        </div>;
      })()}
    </div>
  );
}
