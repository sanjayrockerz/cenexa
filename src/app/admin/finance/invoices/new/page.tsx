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


  // Discounts & Tax
  const [discountType, setDiscountType] = useState<"NONE" | "FLAT" | "PERCENT">("NONE");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [gstMode, setGstMode] = useState<"NONE" | "INTRA_STATE" | "INTER_STATE">("NONE");
  const [gstRatePercent, setGstRatePercent] = useState<number>(18);
  const [notes, setNotes] = useState("Payment due within 14 days of invoice date.");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const invoiceRequestKey = useRef<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [createdInvoice, setCreatedInvoice] = useState<InvoiceEntity | null>(null);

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
          customerId: selectedCustomerId, issueDate, dueDate, gstEnabled: gstMode !== "NONE",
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={previewing || isSubmitting}
            onClick={handlePreviewInvoice}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-all cursor-pointer disabled:opacity-60"
          >
            {previewing ? "Preparing preview..." : "Preview invoice"}
          </button>
          <Link
            href={returnTo === "credit-emi" ? "/admin/finance/credit-emi" : "/admin/finance/invoices"}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title={returnTo === "credit-emi" ? "Back to EMI" : "Back to invoices"}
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
        {/* Invoice details and services */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-6">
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
                onClick={() => setInvoiceType("ADVANCE_INVOICE")}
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
                  <NumericInput
                    min="0"
                    value={discountValue}
                    onValueChange={setDiscountValue}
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

          </div>
        </div>

        {/* Right Column: Real-Time Live Invoice Preview matching media_1795795168921_0427baed.png */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1">
            Live invoice preview
          </div>

          {/* High-Fidelity A4 Document Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md p-6 sm:p-8 space-y-6 text-slate-800 font-sans text-xs">
            <div className="flex items-start justify-between gap-4 border border-slate-300 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <Image src="/images/cenexa-horizontal.png" alt="Cenexa Systems" width={2300} height={560} className="h-auto w-32 object-contain" priority />
                <div className="min-w-0 text-[9px] leading-4 text-slate-600">
                  <strong className="block truncate text-xs text-[#17212b]">{companySettings?.legalName || companySettings?.companyName || "Cenexa Systems"}</strong>
                  {companySettings?.gstin && <span className="block">GSTIN: {companySettings.gstin}</span>}
                  {companySettings?.address && <span className="block">{companySettings.address}</span>}
                  {companySettings?.phone && <span className="block">Mobile: {companySettings.phone}</span>}
                  {companySettings?.email && <span className="block">Email: {companySettings.email}</span>}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <h3 className="text-base font-bold tracking-[.12em] text-[#124BFF]">{invoiceType === "ADVANCE_INVOICE" ? "ADVANCE DOCUMENT" : gstMode !== "NONE" ? "TAX INVOICE" : "INVOICE"}</h3>
                <span className="text-[9px] uppercase font-bold text-slate-500">Unissued preview</span>
              </div>
            </div>

            {/* Bill To & Meta Details */}
            <div className="grid grid-cols-2 gap-4 text-[11px]">
              <div>
                <span className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Customer details</span>
                <strong className="text-xs font-bold text-slate-900 block">{selectedCustomer?.companyName || "Select a customer"}</strong>
                <span className="text-slate-600 block">{selectedCustomer?.contactPerson}</span>
                <span className="text-slate-600 block">{selectedCustomer?.billingAddress}</span>
                {selectedCustomer?.phone && <span className="text-slate-600 block">Mobile: {selectedCustomer.phone}</span>}
                {selectedCustomer?.gstin && <span className="text-slate-600 block">GSTIN: {selectedCustomer.gstin}</span>}
              </div>

              <div className="space-y-1 text-right">
                <div className="flex justify-between sm:justify-end gap-2">
                  <span className="text-slate-500">Invoice date:</span>
                  <span className="font-semibold text-slate-700">{issueDate}</span>
                </div>
                <span className="text-slate-600">Invoice number assigned on issue</span>
              </div>
            </div>

            <div className="overflow-hidden border border-slate-300">
              <table className="w-full text-[11px] text-left">
                <thead className="bg-[#E5EDFF] text-[#17212b] font-semibold">
                  <tr>
                    <th className="border-r border-slate-300 py-2 px-3">Service Description</th>
                    <th className="border-r border-slate-300 py-2 px-2 text-right">Rate</th>
                    <th className="border-r border-slate-300 py-2 px-2 text-center">Qty</th>
                    <th className="py-2 px-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="border-r border-slate-200 py-2 px-3 text-slate-700">{item.description || "Service description"}</td>
                      <td className="border-r border-slate-200 py-2 px-2 text-right font-mono text-slate-700">{formatIndianRupees(item.rate)}</td>
                      <td className="border-r border-slate-200 py-2 px-2 text-center text-slate-700">{item.quantity}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-800">{formatIndianRupees(getLineNet(item))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary Block */}
            <div className="ml-auto w-full max-w-xs space-y-1.5 border border-slate-300 p-3 text-[11px]">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono">{formatIndianRupees(subtotal)}</span></div>
              {discount > 0 && <div className="flex justify-between text-slate-600"><span>Discount</span><span className="font-mono">-{formatIndianRupees(discount)}</span></div>}
              {gstMode !== "NONE" && <>
                <div className="flex justify-between text-slate-600"><span>{gstMode === "INTER_STATE" ? `IGST (${gstRatePercent}%)` : `CGST (${gstRatePercent / 2}%)`}</span><span className="font-mono">{formatIndianRupees(gstMode === "INTER_STATE" ? gstAmount : Math.floor(gstAmount / 2))}</span></div>
                {gstMode === "INTRA_STATE" && <div className="flex justify-between text-slate-600"><span>SGST ({gstRatePercent / 2}%)</span><span className="font-mono">{formatIndianRupees(gstAmount - Math.floor(gstAmount / 2))}</span></div>}
              </>}
              <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-[#17212b]"><span>Total</span><span className="font-mono text-[#124BFF]">{formatIndianRupees(invoiceTotal)}</span></div>
            </div>

            <div className="border border-slate-300 px-3 py-2 text-[10px] text-slate-700"><strong>Total amount (in words):</strong> INR {numberToIndianRupeesWords(invoiceTotal)}</div>

            {/* Payment Details & Signatory */}
            <div className="grid grid-cols-2 border border-slate-300 text-[10px] text-slate-600">
              <div className="space-y-1 border-r border-slate-300 p-3">
                <strong className="block text-[11px] text-slate-800">Bank details</strong>
                {companySettings?.bankAccountHolder && <p>Account name: {companySettings.bankAccountHolder}</p>}
                {companySettings?.bankName && <p>Bank: {companySettings.bankName}</p>}
                {companySettings?.accountNumber && <p>Account number: {companySettings.accountNumber}</p>}
                {companySettings?.ifscCode && <p>IFSC: {companySettings.ifscCode}</p>}
                {companySettings?.upiId && <p>UPI ID: {companySettings.upiId}</p>}
                {!companySettings?.bankName && !companySettings?.accountNumber && !companySettings?.upiId && <p>Bank details are not configured.</p>}
              </div>
              <div className="flex min-h-24 flex-col justify-between p-3">
                <strong className="text-[11px] text-slate-800">For {companySettings?.legalName || companySettings?.companyName || "Cenexa Systems"}</strong>
                <span className="self-end">Authorised Signatory</span>
              </div>
            </div>

            {/* Footer */}
            {previewError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">{previewError}</p>}
            {previewError && <button type="button" onClick={handlePreviewInvoice} className="text-xs font-semibold text-[#124BFF]">Retry preview</button>}
            <div className="border-t border-slate-300 pt-2 text-center text-[10px] text-slate-500">
              {notes || "Thank you for choosing Cenexa Systems."}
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
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Invoice date</dt><dd className="font-semibold text-slate-900">{createdInvoice.issueDate}</dd></div>
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-3"><dt className="text-slate-600">Total invoice value</dt><dd className="text-lg font-bold text-[#17212b]">{formatIndianRupees(createdInvoice.totalPaise / 100)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-slate-600">Payment status</dt><dd className="font-semibold text-slate-900">{createdInvoice.status === "PAID" ? "Fully paid" : createdInvoice.paidPaise > 0 ? "Partially paid" : "Unpaid"}</dd></div>
            </dl>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a href={`/api/admin/invoices/${encodeURIComponent(createdInvoice.id)}/pdf`} download={`Invoice-${createdInvoice.invoiceNumber}.pdf`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Download size={16} /> Download Invoice</a>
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
