"use client";

import { AdminDialog } from "@/components/admin/admin-dialog";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise, rupeesToPaise, ReferralPartnerEntity, CustomerEntity } from "@/types/admin";
import {
  getReferralPartners,
  getReferralPartnerPage,
  getReferralPartnersForExport,
  createReferralPartner,
  recordReferralPayout,
  getReferralMonthlySummary,
} from "@/lib/data/referrals";
import type { ReferralMonthlySummary } from "@/lib/admin-controls/referral-monthly";
import { getCustomers } from "@/lib/data/customers";
import { NumericInput } from "@/components/ui/numeric-input";
import { Plus, X, HandCoins, Users, TrendingUp, Wallet, Clock3 } from "lucide-react";
import { orderPaymentMethods } from "@/lib/admin-controls/payment-methods";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { displayLabel } from "@/lib/admin-controls/display-labels";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";

async function withTimeout<T>(promise: Promise<T>, label: string, timeoutMs = 15000): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error(`${label} timed out. Retry to load the latest data.`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

function ReferralMonthlyChart({
  rows,
  loading,
  error,
  onRetry,
}: {
  rows: ReferralMonthlySummary[];
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  if (loading) return <div role="status" className="rounded-lg bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">Loading referral activity…</div>;
  if (error) return <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-4 text-center text-xs text-rose-800"><span role="alert">{error}</span><button type="button" onClick={onRetry} className="rounded-md border border-rose-300 bg-white px-3 py-1.5 font-semibold hover:bg-rose-100">Retry</button></div>;
  if (rows.length === 0) return <div className="rounded-lg bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">No eligible commission receipts yet.</div>;

  const visibleRows = rows.slice(0, 8).reverse();
  const max = Math.max(1, ...visibleRows.flatMap((row) => [row.earnedPaise, row.paidPaise]));
  return <div className="overflow-x-auto pb-1"><div className="grid min-w-[520px] grid-cols-4 gap-3 sm:grid-cols-8">{visibleRows.map((row) => <div key={row.month} className="flex min-w-0 flex-col items-center gap-2" aria-label={`${row.month}: commission earned ${formatPaise(row.earnedPaise)}, paid out ${formatPaise(row.paidPaise)}`}>
    <div className="flex h-28 w-full items-end justify-center gap-1.5 rounded-lg bg-slate-50 px-2 pt-2" role="img" aria-label={`${row.month} referral performance chart`}>
      <div title={`Earned ${formatPaise(row.earnedPaise)}`} className="w-3.5 rounded-t bg-violet-600 sm:w-5" style={{ height: `${Math.max(row.earnedPaise > 0 ? 5 : 0, row.earnedPaise / max * 100)}%` }} />
      <div title={`Paid ${formatPaise(row.paidPaise)}`} className="w-3.5 rounded-t bg-emerald-600 sm:w-5" style={{ height: `${Math.max(row.paidPaise > 0 ? 5 : 0, row.paidPaise / max * 100)}%` }} />
    </div>
    <span className="text-center text-[10px] font-medium text-slate-600">{row.month}</span>
    <span className="sr-only">Earned {formatPaise(row.earnedPaise)}; Paid {formatPaise(row.paidPaise)}</span>
  </div>)}</div></div>;
}

export default function ReferralsPage() {
  const [partners, setPartners] = useState<ReferralPartnerEntity[]>([]);
  const [partnerPage, setPartnerPage] = useState<ReferralPartnerEntity[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SETTLED">("ALL");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const listRequest = useRef(0);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [monthlySummary, setMonthlySummary] = useState<ReferralMonthlySummary[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dateRange = useMemo(() => {
    try { return { range: normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }), error: "" }; }
    catch (error) { return { range: {}, error: error instanceof Error ? error.message : "Invalid date range." }; }
  }, [datePreset, dateFrom, dateTo]);
  const fetchPartnerPage = useCallback(async () => {
    const request = ++listRequest.current;
    if (dateRange.error) { setListError(dateRange.error); setListLoading(false); return; }
    if (query !== debouncedQuery) { setListLoading(true); return; }
    setListLoading(true);
    try {
      const result = await getReferralPartnerPage({ query: debouncedQuery, status: statusFilter, dateFrom: dateRange.range.from, dateTo: dateRange.range.to, page, limit: 20 });
      if (request !== listRequest.current) return;
      if (page > result.totalPages) { setPage(result.totalPages); return; }
      setPartnerPage(result.partners); setTotal(result.total); setTotalPages(result.totalPages); setListError("");
    } catch (error) { if (request === listRequest.current) setListError(error instanceof Error ? error.message : "Unable to load referral partners."); }
    finally { if (request === listRequest.current) setListLoading(false); }
  }, [dateRange, query, debouncedQuery, statusFilter, page]);
  useAdminRefresh(() => { void fetchPartnerPage(); void loadData().catch((error) => setActionError(error instanceof Error ? error.message : "Could not refresh referral totals.")); });
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedQuery(query), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => { void fetchPartnerPage(); return () => { listRequest.current += 1; }; }, [fetchPartnerPage]);

  // Add Partner Modal
  const [isAddPartnerOpen, setIsAddPartnerOpen] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [referrerCustomerId, setReferrerCustomerId] = useState("");
  const [referredClient, setReferredClient] = useState("");
  const [referredCustomerId, setReferredCustomerId] = useState("");
  const [commissionType, setCommissionType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
  const [commissionVal, setCommissionVal] = useState(10);
  const [policyType, setPolicyType] = useState<"FIRST_ORDER" | "RECURRING" | "CAPPED">("FIRST_ORDER");
  const [capRupees, setCapRupees] = useState(50000);

  // Record Payout Modal
  const [isPayoutOpen, setIsPayoutOpen] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [payoutRupees, setPayoutRupees] = useState(5000);
  const [payoutMode, setPayoutMode] = useState<"BANK_TRANSFER" | "CASH">("BANK_TRANSFER");
  const [payoutNote, setPayoutNote] = useState("");
  const payoutRequestKey = useRef<string | null>(null);
  const pendingPayout = useRef<Parameters<typeof recordReferralPayout> | null>(null);
  const [payoutRequestStarted, setPayoutRequestStarted] = useState(false);
  const partnerRequestKey = useRef<string | null>(null);
  const pendingPartner = useRef<Parameters<typeof createReferralPartner>[0] | null>(null);
  const [partnerRequestStarted, setPartnerRequestStarted] = useState(false);

  const loadMonthlyActivity = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const summary = await withTimeout(getReferralMonthlySummary(), "Referral activity");
      setMonthlySummary(summary);
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Could not load referral activity.");
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [data, customerResult] = await Promise.all([
        withTimeout(getReferralPartners(), "Referral partners"),
        withTimeout(getCustomers({ status: "ACTIVE", limit: 100 }), "Customer list"),
      ]);
      setPartners(data);
      setCustomers(customerResult.customers);
      setActionError(null);
      void loadMonthlyActivity();
      return data;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not load referral totals.");
      throw error;
    } finally {
      setLoading(false);
    }
  }, [loadMonthlyActivity]);

  useEffect(() => {
    loadData().then((data) => {
      const params = new URLSearchParams(window.location.search);
      const partnerId = params.get("partnerId");
      if (params.get("action") !== "payout" || !partnerId) return;
      const partner = data.find((item) => item.id === partnerId && item.balancePaise > 0);
      if (!partner) return;
      setSelectedPartnerId(partner.id);
      setPayoutRupees(partner.balancePaise / 100);
      setPayoutNote(`Commission settlement for ${partner.partnerCode}`);
      setIsPayoutOpen(true);
    }).catch((error) => {
      setActionError(error instanceof Error ? error.message : "Could not load referral payout details.");
    });
  }, [loadData]);

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      const payload: Parameters<typeof createReferralPartner>[0] = pendingPartner.current || {
        partnerName,
        contactPhone: partnerPhone,
        contactEmail: partnerEmail,
        referrerCustomerId: referrerCustomerId || undefined,
        referredCustomerId: referredCustomerId || undefined,
        referredCustomerName: referredClient,
        commissionType,
        commissionValue: commissionVal,
        policyType,
        capPaise: policyType === "CAPPED" ? rupeesToPaise(capRupees) : undefined,
        idempotencyKey: partnerRequestKey.current || (partnerRequestKey.current = crypto.randomUUID()),
      };
      pendingPartner.current = payload;
      setPartnerRequestStarted(true);
      const created = await createReferralPartner(payload);
      partnerRequestKey.current = null;
      pendingPartner.current = null;
      setPartnerRequestStarted(false);
      setPartners((current) => [created, ...current]);
      void fetchPartnerPage();
      setIsAddPartnerOpen(false);
      setPartnerName("");
      setPartnerPhone("");
      setPartnerEmail("");
      setReferrerCustomerId("");
      setReferredClient("");
      setReferredCustomerId("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save referral partner.");
    } finally {
      setSaving(false);
    }
  };

  const startSeparatePartner = () => {
    if (saving || !window.confirm("Check referral partners and audit history first. The previous request may already have been recorded. Start a separate partner anyway?")) return;
    pendingPartner.current = null;
    partnerRequestKey.current = null;
    setPartnerRequestStarted(false);
    setPartnerName("");
    setPartnerPhone("");
    setPartnerEmail("");
    setReferredClient("");
    setReferredCustomerId("");
    setReferrerCustomerId("");
    setActionError(null);
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      const payload: Parameters<typeof recordReferralPayout> = pendingPayout.current || [selectedPartnerId, rupeesToPaise(payoutRupees), payoutMode, payoutNote || "Commission settlement", payoutRequestKey.current || (payoutRequestKey.current = crypto.randomUUID())];
      pendingPayout.current = payload;
      setPayoutRequestStarted(true);
      const updated = await recordReferralPayout(...payload);
      payoutRequestKey.current = null;
      pendingPayout.current = null;
      setPayoutRequestStarted(false);
      if (updated) setPartners((current) => current.map((p) => (p.id === updated.id ? updated : p)));
      void fetchPartnerPage();
      void loadMonthlyActivity();
      setIsPayoutOpen(false);
      setSelectedPartnerId("");
      setPayoutNote("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not record referral payout.");
    } finally {
      setSaving(false);
    }
  };

  const startSeparatePayout = () => {
    if (saving || !window.confirm("Check referral payouts and audit history first. The previous request may already have been recorded. Start a separate payout anyway?")) return;
    pendingPayout.current = null;
    payoutRequestKey.current = null;
    setPayoutRequestStarted(false);
    setSelectedPartnerId("");
    setPayoutRupees(0);
    setPayoutNote("");
    setActionError(null);
  };

  const totalEarnedPaise = partners.reduce((s, p) => s + p.earnedPaise, 0);
  const totalPaidPaise = partners.reduce((s, p) => s + p.paidPaise, 0);
  const totalBalancePaise = partners.reduce((s, p) => s + p.balancePaise, 0);
  const searchPending = query !== debouncedQuery;
  const displayedPartners = listLoading || listError || searchPending ? [] : partnerPage;
  const exportPartners = (format: ReportFormat) => { void (async () => {
    if (dateRange.error) { setListError(dateRange.error); return; }
    try {
      const rows = await getReferralPartnersForExport({ query, status: statusFilter, dateFrom: dateRange.range.from, dateTo: dateRange.range.to });
      await downloadReport("cenexa-referral-partners.csv", [["Partner code", "Partner", "Phone", "Email", "Referred customer", "Commission type", "Commission value", "Earned (INR)", "Paid (INR)", "Pending (INR)", "Status", "Registered"], ...rows.map((partner) => [partner.partnerCode, partner.partnerName, partner.contactPhone, partner.contactEmail, partner.referredCustomerName, displayLabel(partner.commissionType), partner.commissionValue, (partner.earnedPaise / 100), (partner.paidPaise / 100), (partner.balancePaise / 100), displayLabel(partner.status), partner.createdAt])], format);
    } catch (error) { setListError(error instanceof Error ? error.message : "Unable to export referral partners."); }
  })(); };

  return (
    <AdminModulePage
      title="Referrals"
      description="Manage partners, commissions and payouts."
      badge="MANAGEMENT / REFERRALS"
      headerActions={<>
        <button type="button" onClick={() => setIsPayoutOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><HandCoins size={14} className="text-emerald-600" />Record Payout</button>
        <button type="button" onClick={() => setIsAddPartnerOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#124BFF] px-3 font-bold text-xs text-white hover:bg-blue-700"><Plus size={14} />Add Partner</button>
      </>}
      stats={[
        { label: "Active Partners", value: loading ? "—" : String(partners.filter((partner) => partner.status === "ACTIVE").length), tone: "blue" as const, icon: <Users size={18} /> },
        { label: "Commission Earned", value: loading ? "—" : formatPaise(totalEarnedPaise), tone: "purple" as const, icon: <TrendingUp size={18} /> },
        { label: "Paid Out", value: loading ? "—" : formatPaise(totalPaidPaise), tone: "green" as const, icon: <Wallet size={18} /> },
        { label: "Pending Payout", value: loading ? "—" : formatPaise(totalBalancePaise), description: "Current partner balances", tone: "orange" as const, icon: <Clock3 size={18} /> },
      ]}
    >
      <div className="space-y-4">
        {actionError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {actionError}
          </div>
        )}
        <p className="text-[11px] text-slate-500">Commissions accrue only when eligible customer payments are received. Partner balances show the current amount available for payout.</p>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3"><h2 className="text-sm font-bold text-[#0B1F40]">Commission activity</h2><p className="mt-1 text-[11px] text-slate-500">Earnings and payouts by month recorded; current balances are shown above.</p></div>
          <ReferralMonthlyChart rows={monthlySummary} loading={summaryLoading} error={summaryError} onRetry={() => void loadMonthlyActivity()} />
          <div className="mt-3 flex gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-violet-600" />Commission earned</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-600" />Paid out</span></div>
        </section>

        <AdminFilterToolbar
          search={query} onSearchChange={(value) => { if (value !== query) { listRequest.current += 1; setListLoading(true); } setQuery(value); setPage(1); }} searchPlaceholder="Search partner, customer, code or contact…"
          datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setPage(1); }} dateFrom={dateFrom} dateTo={dateTo}
          onDateFromChange={(value) => { setDateFrom(value); setPage(1); }} onDateToChange={(value) => { setDateTo(value); setPage(1); }}
          status={statusFilter} statuses={[{ value: "ACTIVE", label: "Active" }, { value: "SETTLED", label: "Settled" }]} onStatusChange={(value) => { setStatusFilter(value as typeof statusFilter); setPage(1); }}
          onClear={() => { setQuery(""); setStatusFilter("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setPage(1); }} onExport={exportPartners}
        />
        <p className="text-xs text-slate-500">Filters apply to partner registration date and the table below. Commission totals and monthly earnings above are all-time.</p>
        {listError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{listError}</p>}
        {/* Partners Ledger Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Partner Code</th>
                  <th className="py-2.5 px-3">Partner Name &amp; Contact</th>
                  <th className="py-2.5 px-3">Referred Client</th>
                  <th className="py-2.5 px-3">Commission Rule</th>
                  <th className="py-2.5 px-3 text-right">Earned</th>
                  <th className="py-2.5 px-3 text-right">Paid</th>
                  <th className="py-2.5 px-3 text-right">Pending Balance</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listLoading || searchPending ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      Loading referral records...
                    </td>
                  </tr>
                ) : displayedPartners.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center space-y-3">
                      <p className="text-slate-500">{listError ? "Referral partners could not be loaded." : "No referral partners match the current filters."}</p>
                      <div>
                        <button
                          type="button"
                          onClick={() => setIsAddPartnerOpen(true)}
                          className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                        >
                          + Register First Partner
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedPartners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{p.partnerCode}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{p.partnerName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {p.contactPhone} {p.contactEmail && `• ${p.contactEmail}`}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{p.referredCustomerName}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {p.commissionType === "PERCENTAGE"
                          ? `${p.commissionValue}% on collections`
                          : `₹${p.commissionValue.toLocaleString()} flat per client`}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-bold text-slate-900">
                        {formatPaise(p.earnedPaise)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-500 font-semibold">
                        {formatPaise(p.paidPaise)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-extrabold text-amber-700">
                        {p.balancePaise > 0 ? formatPaise(p.balancePaise) : "₹0"}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === "SETTLED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {displayLabel(p.status)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {p.balancePaise > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (!pendingPayout.current) {
                                setSelectedPartnerId(p.id);
                                setPayoutRupees(Math.round(p.balancePaise / 100));
                              }
                              setIsPayoutOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-[10px] shadow-2xs"
                          >
                            Pay Partner
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-semibold">All Settled</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-600"><span>{listLoading || listError || searchPending ? "Loading partners" : `${total} matching partners · Page ${page} of ${totalPages}`}</span><div className="flex gap-2"><button type="button" disabled={page <= 1 || listLoading || searchPending} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages || listLoading || searchPending} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40">Next</button></div></div>
      </div>

      {/* Add Partner Modal */}
      {isAddPartnerOpen && (
        <AdminDialog open onClose={() => { if (!saving) setIsAddPartnerOpen(false); }} size="large" label="Add referral partner">
            <div className="admin-dialog__header">
              <h3 className="font-bold text-base text-[#0B1F40]">Add Referral Partner</h3>
              <button
                type="button"
                onClick={() => setIsAddPartnerOpen(false)}
                disabled={saving}
                aria-label="Close referral partner form"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePartner} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3.5 text-xs">
              {actionError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{actionError}</p>}
              {partnerRequestStarted && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">The previous request may have completed. Its details are locked; retry the same request or check partners and audit history before starting another.<button type="button" disabled={saving} onClick={startSeparatePartner} className="ml-2 font-bold underline">Start a separate partner</button></div>}
              <fieldset disabled={partnerRequestStarted} className="space-y-3.5">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Partner Full Name *</label>
                <input
                  type="text"
                  required
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="e.g. Arun Kumar (ABC Tech)"
                  className="w-full h-9 rounded-lg border border-slate-200 px-3"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={partnerPhone}
                    onChange={(e) => setPartnerPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    value={partnerEmail}
                    onChange={(e) => setPartnerEmail(e.target.value)}
                    placeholder="partner@agency.com"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Referred Client / Business *</label>
                <select
                  required
                  value={referredCustomerId}
                  onChange={(e) => {
                    const customer = customers.find((item) => item.id === e.target.value);
                    setReferredCustomerId(e.target.value);
                    setReferredClient(customer?.companyName || "");
                  }}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value="">Select an existing customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.code} — {customer.companyName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Referrer customer relationship (optional)</label>
                <select
                  value={referrerCustomerId}
                  onChange={(e) => setReferrerCustomerId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value="">External referrer / no customer account</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.code} — {customer.companyName}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-400">External people remain valid partners; this only links an existing customer when applicable.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Commission Policy</label>
                  <select
                    value={policyType}
                    onChange={(e) => setPolicyType(e.target.value as "FIRST_ORDER" | "RECURRING" | "CAPPED")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="FIRST_ORDER">First order</option>
                    <option value="RECURRING">Recurring receipts</option>
                    <option value="CAPPED">Recurring with cap</option>
                  </select>
                </div>
                {policyType === "CAPPED" && (
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Commission Cap (₹)</label>
                    <NumericInput
                      min={1}
                      value={capRupees}
                      onValueChange={setCapRupees}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Commission Type</label>
                  <select
                    value={commissionType}
                    onChange={(e) => setCommissionType(e.target.value as "PERCENTAGE" | "FLAT")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FLAT">Flat Rupee (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">
                    {commissionType === "PERCENTAGE" ? "Percentage Rate (%)" : "Flat Amount (₹)"}
                  </label>
                  <NumericInput
                    min={1}
                    max={commissionType === "PERCENTAGE" ? 100 : undefined}
                    value={commissionVal}
                    onValueChange={setCommissionVal}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right"
                  />
                </div>
              </div>

              </fieldset>
              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsAddPartnerOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs"
                >
                  {saving ? "Saving…" : partnerRequestStarted ? "Retry saving" : "Save Partner"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}

      {/* Record Payout Modal */}
      {isPayoutOpen && (
        <AdminDialog open onClose={() => { if (!saving) setIsPayoutOpen(false); }} size="medium" label="Record referral payout">
            <div className="admin-dialog__header">
              <h3 className="font-bold text-base text-[#0B1F40]">Record Referral Payout</h3>
              <button
                type="button"
                onClick={() => setIsPayoutOpen(false)}
                disabled={saving}
                aria-label="Close payout form"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordPayout} className="admin-dialog__form">
              <div className="admin-dialog__body space-y-3.5 text-xs">
              {actionError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700">{actionError}</p>}
              {payoutRequestStarted && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">The previous request may have completed. Its details are locked; retry the same request or check payouts and audit history before starting another.<button type="button" disabled={saving} onClick={startSeparatePayout} className="ml-2 font-bold underline">Start a separate payout</button></div>}
              <fieldset disabled={payoutRequestStarted} className="space-y-3.5">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Referral Partner *</label>
                <select
                  required
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                >
                  <option value="">Select Partner</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.partnerName} (Pending: {formatPaise(p.balancePaise)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Payout Amount (₹) *</label>
                  <NumericInput
                    min={1}
                    required
                    value={payoutRupees}
                    onValueChange={setPayoutRupees}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Payment Mode</label>
                  <select
                    value={payoutMode}
                    onChange={(e) => setPayoutMode(e.target.value as "BANK_TRANSFER" | "CASH")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {orderPaymentMethods([{ value: "BANK_TRANSFER", label: "Bank Transfer / UPI" }, { value: "CASH", label: "Cash" }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Transaction Ref / Notes</label>
                <input
                  type="text"
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  placeholder="e.g. UTR #394829104 via HDFC"
                  className="w-full h-9 rounded-lg border border-slate-200 px-3"
                />
              </div>

              </fieldset>
              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => setIsPayoutOpen(false)}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs"
                >
                  {saving ? "Saving…" : payoutRequestStarted ? "Retry saving" : "Confirm Settlement"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}
    </AdminModulePage>
  );
}
