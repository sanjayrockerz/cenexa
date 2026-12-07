"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Clock, Plus, CheckCircle2, AlertCircle, ChevronDown, ChevronRight, Check, Pencil, AlertTriangle } from "lucide-react";
import { AdvanceOrderEntity, CustomerEntity, formatPaise, rupeesToPaise } from "@/types/admin";
import {
  getAdvanceOrders,
  createAdvanceOrder,
  getAdvanceRelationshipOptions,
  markAdvanceInstalmentPaid,
  correctDuplicateAdvanceReceipt,
  editAdvanceOrder,
  CreateAdvanceOrderInput,
  AdvanceRelationshipOptions,
} from "@/lib/data/advances";
import { getCustomers } from "@/lib/data/customers";
import { NumericInput } from "@/components/ui/numeric-input";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { buildCsv } from "@/lib/admin-controls/csv";
import { displayLabel, divisionLabel } from "@/lib/admin-controls/display-labels";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";

export default function AdvancesPage() {
  const [advances, setAdvances] = useState<AdvanceOrderEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [division, setDivision] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "PARTLY_PAID" | "SETTLED" | "CANCELLED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [businessDivision, setBusinessDivision] = useState<"WEB_DEV" | "DIGITAL_MKT">("DIGITAL_MKT");
  const [projectId, setProjectId] = useState("");
  const [relationshipOptions, setRelationshipOptions] = useState<AdvanceRelationshipOptions>({ projects: [] });
  const [relationshipOptionsError, setRelationshipOptionsError] = useState<string | null>(null);
  const [totalOrderRupees, setTotalOrderRupees] = useState(0);
  const [depositRupees, setDepositRupees] = useState(0);
  const [depositDueDate, setDepositDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [depositPaidDate, setDepositPaidDate] = useState(new Date().toISOString().split("T")[0]);
  const [depositReceived, setDepositReceived] = useState(false);
  const [depositPaymentMode, setDepositPaymentMode] = useState<"CASH" | "BANK_TRANSFER">("BANK_TRANSFER");
  const [depositReference, setDepositReference] = useState("");
  const [futureInstalments, setFutureInstalments] = useState<{ amountRupees: number; dueDate: string }[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createRequestKey = useRef<string | null>(null);
  const [balanceDueDate, setBalanceDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split("T")[0];
  });
  const [notes, setNotes] = useState("");
  const [editingAdv, setEditingAdv] = useState<AdvanceOrderEntity | null>(null);
  const [editTotalRupees, setEditTotalRupees] = useState(0);
  const [editNotes, setEditNotes] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editPendingInsts, setEditPendingInsts] = useState<{ amountRupees: number; dueDate: string }[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<{ advanceId: string; advanceNumber: string; paymentId: string; amountPaise: number } | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [isCorrectingDuplicate, setIsCorrectingDuplicate] = useState(false);

  const loadData = async () => {
    const [advData, cusData] = await Promise.all([getAdvanceOrders(division), getCustomers()]);
    setAdvances(advData);
    const requestedAdvanceId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("advanceId") : null;
    if (requestedAdvanceId && advData.some((advance) => advance.id === requestedAdvanceId)) setExpandedId(requestedAdvanceId);
    setCustomers(cusData.customers);
    if (cusData.customers.length > 0 && !selectedCustomerId) {
      setSelectedCustomerId(cusData.customers[0].id);
    }
  };

  useAdminRefresh(loadData);

  useEffect(() => {
    loadData();
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qCus = sp.get("customerId");
      if (qCus) {
        setSelectedCustomerId(qCus);
        setIsModalOpen(true);
      }
    }
  }, [division]);

  useEffect(() => {
    if (!isModalOpen || !selectedCustomerId) return;
    let cancelled = false;
    setRelationshipOptionsError(null);
    getAdvanceRelationshipOptions(selectedCustomerId)
      .then((options) => { if (!cancelled) setRelationshipOptions(options); })
      .catch((error) => { if (!cancelled) setRelationshipOptionsError(error instanceof Error ? error.message : "Could not load linked projects."); });
    return () => { cancelled = true; };
  }, [isModalOpen, selectedCustomerId]);

  const dateRangeResult = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const filteredAdvances = advances.filter((a) => {
    if (dateRangeResult.error) return false;
    if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
    if (customerFilter && a.customerId !== customerFilter) return false;
    if (dateRangeResult.range.from && (!a.nextDueDate || a.nextDueDate < dateRangeResult.range.from)) return false;
    if (dateRangeResult.range.to && (!a.nextDueDate || a.nextDueDate > dateRangeResult.range.to)) return false;
    const term = searchQuery.trim().toLocaleLowerCase();
    if (term && ![a.advanceNumber, a.customerName, a.invoiceNumber, a.businessDivision, a.status, a.notes].some((value) => value?.toLocaleLowerCase().includes(term))) return false;
    return true;
  });

  const exportAdvances = () => {
    if (dateRangeResult.error) return;
    const csv = buildCsv([
      ["Advance Number", "Customer", "Division", "Invoice", "Next Due Date", "Total Order (INR)", "Received (INR)", "Outstanding (INR)", "Status"],
      ...filteredAdvances.map((advance) => [advance.advanceNumber, advance.customerName, advance.businessDivision, advance.invoiceNumber || "", advance.nextDueDate || "", (advance.totalOrderValuePaise / 100).toFixed(2), (advance.receivedPaise / 100).toFixed(2), (advance.balancePaise / 100).toFixed(2), advance.status]),
    ]);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "cenexa-advances-filtered.csv"; anchor.click(); URL.revokeObjectURL(url);
  };

  const openAdvances = filteredAdvances.filter((advance) => advance.status === "OPEN" || advance.status === "PARTLY_PAID");
  const totalOrderValuePaise = openAdvances.reduce((acc, curr) => acc + curr.totalOrderValuePaise, 0);
  const totalReceivedPaise = filteredAdvances
    .filter((advance) => advance.status !== "CANCELLED")
    .reduce((acc, curr) => acc + curr.receivedPaise, 0);
  const totalBalancePaise = openAdvances.reduce((acc, curr) => acc + curr.balancePaise, 0);

  const openNewAdvance = () => {
    setCreateError(null);
    setDepositReceived(false);
    setDepositReference("");
    setProjectId("");
    setFutureInstalments([{ amountRupees: Math.max(0, totalOrderRupees - depositRupees), dueDate: balanceDueDate }]);
    createRequestKey.current = null;
    setIsModalOpen(true);
  };

  const handleCreateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || isSubmitting) return;
    setCreateError(null);
    const scheduledTotal = Math.max(0, depositRupees) + futureInstalments.reduce((sum, instalment) => sum + instalment.amountRupees, 0);
    if (depositRupees < 0 || depositRupees > totalOrderRupees || Math.abs(scheduledTotal - totalOrderRupees) > 0.005) {
      setCreateError("Booking advance and future instalments must add up to the total order value.");
      return;
    }

    const payload: CreateAdvanceOrderInput = {
      idempotencyKey: createRequestKey.current || (createRequestKey.current = crypto.randomUUID()),
      customerId: selectedCustomerId,
      projectId: projectId || undefined,
      businessDivision,
      totalOrderValuePaise: rupeesToPaise(totalOrderRupees),
      initialReceiptReference: depositReference,
      paymentMode: depositPaymentMode,
      instalments: [
        ...(depositRupees > 0 ? [{
          instalmentNumber: 1,
          amountPaise: rupeesToPaise(depositRupees),
          dueDate: depositReceived ? depositPaidDate : depositDueDate,
          status: depositReceived ? "PAID" as const : "PENDING" as const,
          paidDate: depositReceived ? depositPaidDate : undefined,
          paymentMode: depositReceived ? depositPaymentMode : undefined,
        }] : []),
        ...futureInstalments.filter((instalment) => instalment.amountRupees > 0).map((instalment, index) => ({
          instalmentNumber: (depositRupees > 0 ? 2 : 1) + index,
          amountPaise: rupeesToPaise(instalment.amountRupees),
          dueDate: instalment.dueDate,
          status: "PENDING" as const,
        })),
      ],
      notes,
    };

    setIsSubmitting(true);
    try {
      await createAdvanceOrder(payload);
      createRequestKey.current = null;
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Could not save the advance order. Your entries are still here; retry safely.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkPaid = async (advanceId: string, instalmentId: string) => {
    await markAdvanceInstalmentPaid(advanceId, instalmentId, "BANK_TRANSFER");
    await loadData();
  };

  const handleCorrectDuplicate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!correctionTarget || isCorrectingDuplicate) return;
    setIsCorrectingDuplicate(true);
    setCorrectionError(null);
    try {
      await correctDuplicateAdvanceReceipt({
        advanceId: correctionTarget.advanceId,
        paymentId: correctionTarget.paymentId,
        reason: correctionReason,
      });
      setCorrectionTarget(null);
      setCorrectionReason("");
      await loadData();
    } catch (error) {
      setCorrectionError(error instanceof Error ? error.message : "Duplicate advance correction failed.");
    } finally {
      setIsCorrectingDuplicate(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-[#124BFF] text-xs font-bold mb-2">
            <Clock size={13} />
            <span>FINANCE / ADVANCE DASHBOARD</span>
          </div>
          <h1 className="text-2xl font-black text-[#0B1F40] tracking-tight">Advance Orders &amp; Deposits</h1>
          <p className="text-xs text-slate-500 mt-1">
            Track advance orders, upfront collections, instalment timelines and settlement notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewAdvance}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-md shadow-blue-500/10 transition-all hover:scale-[1.02]"
        >
          <Plus size={15} /> New Advance Order
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Total Advance Orders</div>
          <div className="text-xl font-bold font-mono text-[#0B1F40] mt-1">{formatPaise(totalOrderValuePaise)}</div>
          <div className="text-[10px] text-slate-400 mt-1">{openAdvances.length} open orders</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Advance Collected</div>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{formatPaise(totalReceivedPaise)}</div>
          <div className="text-[10px] text-emerald-600 font-bold mt-1">● Realized in payments</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-400">Pending Advance Balance</div>
          <div className="text-xl font-bold font-mono text-amber-600 mt-1">{formatPaise(totalBalancePaise)}</div>
          <div className="text-[10px] text-amber-600 font-medium mt-1">Awaiting delivery settlement</div>
        </div>
      </div>

      <AdminFilterToolbar
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search advance, customer, invoice or note…"
        datePreset={datePreset}
        onDatePresetChange={(preset) => { setDatePreset(preset); if (preset !== "CUSTOM") { const range = normalizeAdminDateRange(preset); setDateFrom(range.from || ""); setDateTo(range.to || ""); } }}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(value) => { setDateFrom(value); setDatePreset("CUSTOM"); }}
        onDateToChange={(value) => { setDateTo(value); setDatePreset("CUSTOM"); }}
        customers={customers.map((customer) => ({ id: customer.id, code: customer.code, name: customer.companyName }))}
        customerId={customerFilter}
        onCustomerChange={setCustomerFilter}
        division={division}
        onDivisionChange={setDivision}
        status={statusFilter}
        statuses={[{ value: "OPEN", label: "Open" }, { value: "PARTLY_PAID", label: "Partly paid" }, { value: "SETTLED", label: "Settled" }, { value: "CANCELLED", label: "Cancelled" }]}
        onStatusChange={(value) => setStatusFilter(value as typeof statusFilter)}
        onClear={() => { setSearchQuery(""); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setCustomerFilter(""); setDivision("COMBINED"); setStatusFilter("ALL"); }}
        onExport={exportAdvances}
      />
      <p className="-mt-4 text-[11px] text-slate-500">Date filters use each advance order’s next due date.</p>
      {dateRangeResult.error && <p role="alert" className="text-xs font-medium text-rose-700">{dateRangeResult.error}</p>}

      {/* Advance Orders List */}
      <div className="space-y-4">
        {filteredAdvances.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-600">No advance orders found.</p>
            <p className="text-xs text-slate-400">
              Create an advance order to track upfront deposits and instalment schedules.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
            >
              <Plus size={14} /> Create First Advance Order
            </button>
          </div>
        ) : (
        filteredAdvances.map((adv) => {
          const isExpanded = expandedId === adv.id;
          const percentCollected = Math.round((adv.receivedPaise / adv.totalOrderValuePaise) * 100);

          return (
            <div
              key={adv.id}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden transition-all hover:border-slate-200"
            >
              {/* Card Header Row */}
              <div
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                onClick={() => setExpandedId(isExpanded ? null : adv.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#124BFF] flex items-center justify-center font-bold">
                    <Clock size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#124BFF]">{adv.advanceNumber}</span>
                      <span className="font-bold text-slate-900 text-sm">{adv.customerName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                        {divisionLabel(adv.businessDivision)}
                      </span>
                    </div>
                    {adv.nextDueDate && (
                      <div className="text-[11px] text-amber-600 font-semibold mt-0.5 flex items-center gap-1">
                        <AlertCircle size={12} /> Next unpaid: {adv.nextDueAmountPaise === undefined ? "" : `${formatPaise(adv.nextDueAmountPaise)} on `}{adv.nextDueDate}
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress & Values */}
                <div className="flex items-center gap-6">
                  <div className="w-40 space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
                      <span>Progress</span>
                      <span>{percentCollected}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#124BFF] rounded-full transition-all duration-300"
                        style={{ width: `${percentCollected}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-400 font-medium">Order Value</div>
                    <div className="text-sm font-bold font-mono text-[#0B1F40]">
                      {formatPaise(adv.totalOrderValuePaise)}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-400 font-medium">Balance</div>
                    <div className="text-sm font-bold font-mono text-amber-600">
                      {formatPaise(adv.balancePaise)}
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      adv.status === "SETTLED"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-blue-50 text-blue-700 border border-blue-200"
                    }`}
                  >
                    {adv.status === "CANCELLED" ? "Cancelled · Audit retained" : displayLabel(adv.status)}
                  </span>

                  <button type="button" className="p-1 rounded text-slate-400">
                    {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                </div>
              </div>

              {/* Expanded Instalment Timeline */}
              {isExpanded && (
                <div className="px-6 pb-6 pt-2 bg-slate-50/50 border-t border-slate-100 space-y-4">
                  <div className="text-xs font-bold text-slate-700">Instalments &amp; Milestones Timeline</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {adv.instalments.map((inst) => (
                      <div
                        key={inst.id}
                        className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-800">
                            Instalment #{inst.instalmentNumber} — {formatPaise(inst.amountPaise)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Due: {inst.dueDate} {inst.paidDate && `(Paid on ${inst.paidDate})`}
                          </div>
                        </div>

                        {inst.status === "PAID" ? (
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                              <CheckCircle2 size={14} /> Settled
                            </span>
                            {inst.paymentId && adv.status !== "CANCELLED" && <button
                              type="button"
                              onClick={() => {
                                setCorrectionTarget({ advanceId: adv.id, advanceNumber: adv.advanceNumber, paymentId: inst.paymentId!, amountPaise: inst.amountPaise });
                                setCorrectionReason("");
                                setCorrectionError(null);
                              }}
                              className="text-[11px] font-semibold text-rose-700 hover:underline"
                            >Correct duplicate receipt</button>}
                          </div>
                        ) : inst.status === "REVERSED" || inst.status === "CANCELLED" ? (
                          <span className="text-xs font-semibold text-slate-400">{displayLabel(inst.status)}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMarkPaid(adv.id, inst.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors"
                          >
                            <Check size={12} /> Mark Paid
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {adv.notes && (
                    <div className="text-xs text-slate-500 italic">
                      <strong>Notes:</strong> {adv.notes}
                    </div>
                  )}
                  {adv.status !== "CANCELLED" && <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdv(adv);
                        setEditTotalRupees(adv.totalOrderValuePaise / 100);
                        setEditNotes(adv.notes || "");
                        setEditReason("");
                        setEditError(null);
                        setEditPendingInsts(
                          adv.instalments
                            .filter((i) => i.status !== "PAID")
                            .map((i) => ({ amountRupees: i.amountPaise / 100, dueDate: i.dueDate }))
                        );
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil size={12} /> Edit Order / Schedule
                    </button>
                  </div>}
                </div>
              )}
            </div>
          );
        })
        )}
      </div>

      {/* Edit Advance Order Modal (P1.6) */}
      {editingAdv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Edit Advance Order {editingAdv.advanceNumber}</h2>
            {editError && <div className="p-2 rounded bg-rose-50 text-xs text-rose-700 font-semibold">{editError}</div>}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEditError(null);
                try {
                  await editAdvanceOrder({
                    advanceId: editingAdv.id,
                    totalOrderValuePaise: rupeesToPaise(editTotalRupees),
                    notes: editNotes,
                    reason: editReason,
                    pendingInstalments: editPendingInsts.map((x) => ({
                      amountPaise: rupeesToPaise(x.amountRupees),
                      dueDate: x.dueDate,
                    })),
                  });
                  setEditingAdv(null);
                  await loadData();
                } catch (err) {
                  setEditError(err instanceof Error ? err.message : "Failed to update advance order.");
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Total Order Value (₹)</label>
                  <NumericInput
                    required
                    min={editingAdv.receivedPaise / 100}
                    value={editTotalRupees}
                    onValueChange={setEditTotalRupees}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Audit Reason *</label>
                  <input
                    type="text"
                    required
                    placeholder="Reason for amendment"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-700">Pending Instalments</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditPendingInsts((p) => [
                        ...p,
                        { amountRupees: 0, dueDate: new Date().toISOString().slice(0, 10) },
                      ])
                    }
                    className="text-[#124BFF] font-bold hover:underline"
                  >
                    + Add Instalment
                  </button>
                </div>
                {editPendingInsts.map((inst, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <NumericInput
                      min="1"
                      value={inst.amountRupees}
                      onValueChange={(value) => setEditPendingInsts((p) => p.map((r, i) => (i === idx ? { ...r, amountRupees: value } : r)))}
                      className="flex-1 h-8 px-2 rounded border border-slate-200 font-mono"
                    />
                    <input
                      type="date"
                      value={inst.dueDate}
                      onChange={(e) =>
                        setEditPendingInsts((p) =>
                          p.map((r, i) => (i === idx ? { ...r, dueDate: e.target.value } : r))
                        )
                      }
                      className="h-8 px-2 rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setEditPendingInsts((p) => p.filter((_, i) => i !== idx))}
                      className="text-rose-500 font-bold px-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <input
                type="text"
                placeholder="Notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingAdv(null)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {correctionTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="duplicate-advance-title">
          <form onSubmit={handleCorrectDuplicate} className="w-full max-w-lg space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 text-rose-600" size={20} />
              <div>
                <h2 id="duplicate-advance-title" className="text-base font-bold text-slate-900">Audited duplicate advance correction</h2>
                <p className="mt-1 text-xs leading-5 text-slate-600">This will reverse the linked {formatPaise(correctionTarget.amountPaise)} receipt and cancel {correctionTarget.advanceNumber}, preserving both records and the audit trail. It does not create a cash refund.</p>
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Use only when this receipt never reached the company bank. Existing invoice allocations, multiple paid instalments, or non-matching amounts cause the server to reject the correction.</div>
            {correctionError && <p role="alert" className="text-xs font-semibold text-rose-700">{correctionError}</p>}
            <label className="block text-xs font-semibold text-slate-700">Audit reason (minimum 12 characters)
              <textarea required minLength={12} value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} className="mt-1 min-h-20 w-full rounded-lg border border-slate-300 p-3 font-normal" placeholder="For example: duplicate created after repeat click; second transfer was not received." />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={isCorrectingDuplicate} onClick={() => setCorrectionTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={isCorrectingDuplicate || correctionReason.trim().length < 12} className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{isCorrectingDuplicate ? "Applying audited correction…" : `Reverse receipt and cancel ${correctionTarget.advanceNumber}`}</button>
            </div>
          </form>
        </div>
      )}

      {/* Create Advance Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">New Advance Order</h2>
            <form onSubmit={handleCreateAdvance} className="space-y-4">
              {createError && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"><AlertCircle size={15} className="mt-0.5 shrink-0" />{createError}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Customer *</label>
                  <select
                    value={selectedCustomerId}
                    required
                    onChange={(e) => {
                      const customerId = e.target.value;
                      setSelectedCustomerId(customerId);
                      setProjectId("");
                      const allowed = customers.find((customer) => customer.id === customerId)?.businessDivisions || [];
                      if (allowed.length && !allowed.includes(businessDivision)) setBusinessDivision(allowed[0]);
                    }}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Division</label>
                  <select
                    value={businessDivision}
                    onChange={(e) => setBusinessDivision(e.target.value as "WEB_DEV" | "DIGITAL_MKT")}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {(customers.find((customer) => customer.id === selectedCustomerId)?.businessDivisions || ["WEB_DEV", "DIGITAL_MKT"]).map((division) => (
                      <option key={division} value={division}>{division === "WEB_DEV" ? "Web Development" : "Digital Marketing"}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Linked project (optional)</label>
                  <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white">
                    <option value="">No project link</option>
                    {relationshipOptions.projects.filter((project) => project.businessDivision === businessDivision).map((project) => (
                      <option key={project.id} value={project.id}>{project.code} · {project.name}</option>
                    ))}
                  </select>
                </div>
                {relationshipOptionsError && <p className="text-xs text-rose-600" role="alert">{relationshipOptionsError}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Total order value (₹) *</label>
                  <NumericInput
                    value={totalOrderRupees}
                    min={1}
                    required
                    onValueChange={(value) => {
                      setTotalOrderRupees(value);
                      if (futureInstalments.length === 1) setFutureInstalments([{ ...futureInstalments[0], amountRupees: Math.max(0, value - depositRupees) }]);
                    }}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Expected booking advance (₹)</label>
                  <NumericInput
                    value={depositRupees}
                    min={0}
                    max={totalOrderRupees}
                    onValueChange={(value) => {
                      setDepositRupees(value);
                      if (futureInstalments.length === 1) setFutureInstalments([{ ...futureInstalments[0], amountRupees: Math.max(0, totalOrderRupees - value) }]);
                    }}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <label className="flex items-start gap-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={depositReceived}
                    onChange={(event) => setDepositReceived(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span><strong>Confirm money was actually received.</strong> A payment receipt is created only when this is checked.</span>
                </label>
                {depositReceived && <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Actual receipt date *</label>
                    <input type="date" required value={depositPaidDate} onChange={(event) => setDepositPaidDate(event.target.value)} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Payment method *</label>
                    <select value={depositPaymentMode} onChange={(event) => setDepositPaymentMode(event.target.value as typeof depositPaymentMode)} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white">
                      {PAYMENT_METHOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Transaction reference (optional)</label>
                    <input value={depositReference} onChange={(event) => setDepositReference(event.target.value)} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200" />
                  </div>
                </div>}
              </div>

              {!depositReceived && depositRupees > 0 && <div><label className="block text-xs font-medium text-slate-600 mb-1">Booking advance due date</label><input type="date" value={depositDueDate} onChange={(e) => setDepositDueDate(e.target.value)} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200" /></div>}
              {futureInstalments.map((instalment, index) => <div key={index} className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-slate-600 mb-1">{depositRupees > 0 ? `Instalment ${index + 1} amount (₹)` : `Instalment ${index + 1} amount (₹)`}</label><NumericInput value={instalment.amountRupees} min={0} onValueChange={(value) => setFutureInstalments((items) => items.map((item, i) => i === index ? { ...item, amountRupees: value } : item))} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="block text-xs font-medium text-slate-600 mb-1">Instalment {index + 1} due date</label><input type="date" value={instalment.dueDate} onChange={(event) => setFutureInstalments((items) => items.map((item, i) => i === index ? { ...item, dueDate: event.target.value } : item))} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200" /></div>
              </div>)}
              <button type="button" onClick={() => setFutureInstalments((items) => [...items, { amountRupees: 0, dueDate: balanceDueDate }])} className="text-xs font-semibold text-[#124BFF]">+ Add another scheduled instalment</button>
              <div className="rounded-xl bg-blue-50 px-4 py-3 text-xs text-blue-900 grid gap-2 sm:grid-cols-3">
                <span>Scheduled order value: <strong>{formatPaise(rupeesToPaise(depositRupees + futureInstalments.reduce((sum, item) => sum + item.amountRupees, 0)))}</strong></span>
                <span>Remaining to schedule: <strong>{formatPaise(rupeesToPaise(Math.max(0, totalOrderRupees - depositRupees - futureInstalments.reduce((sum, item) => sum + item.amountRupees, 0))))}</strong></span>
                <span>Actual received: <strong>{formatPaise(depositReceived ? rupeesToPaise(depositRupees) : 0)}</strong></span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Order Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. 50% project kickoff advance."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#124BFF] hover:bg-blue-600 disabled:opacity-60 rounded-lg"
                >
                  {isSubmitting ? "Saving…" : "Create Advance Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
