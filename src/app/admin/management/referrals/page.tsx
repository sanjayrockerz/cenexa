"use client";

import { useState, useEffect, useRef } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { formatPaise, rupeesToPaise, ReferralPartnerEntity, CustomerEntity } from "@/types/admin";
import {
  getReferralPartners,
  createReferralPartner,
  recordReferralPayout,
  getReferralMonthlySummary,
  type ReferralMonthlySummary,
} from "@/lib/data/referrals";
import { getCustomers } from "@/lib/data/customers";
import { NumericInput } from "@/components/ui/numeric-input";
import { Plus, X, HandCoins } from "lucide-react";
import { orderPaymentMethods } from "@/lib/admin-controls/payment-methods";

export default function ReferralsPage() {
  const [partners, setPartners] = useState<ReferralPartnerEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthlySummary, setMonthlySummary] = useState<ReferralMonthlySummary[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
  const [payoutMode, setPayoutMode] = useState<"UPI" | "BANK_TRANSFER" | "CASH">("UPI");
  const [payoutNote, setPayoutNote] = useState("");
  const payoutRequestKey = useRef<string | null>(null);
  const partnerRequestKey = useRef<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [data, customerResult, summary] = await Promise.all([
        getReferralPartners(),
        getCustomers({ status: "ACTIVE", limit: 100 }),
        getReferralMonthlySummary().catch(() => []),
      ]);
      setPartners(data);
      setCustomers(customerResult.customers);
      setMonthlySummary(summary);
      return data;
    } finally {
      setLoading(false);
    }
  };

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
  }, []);

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      const created = await createReferralPartner({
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
      });
      partnerRequestKey.current = null;
      setPartners((current) => [created, ...current]);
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

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      const updated = await recordReferralPayout(
        selectedPartnerId,
        rupeesToPaise(payoutRupees),
        payoutMode,
        payoutNote || "Commission settlement",
        payoutRequestKey.current || (payoutRequestKey.current = crypto.randomUUID())
      );
      payoutRequestKey.current = null;
      if (updated) setPartners((current) => current.map((p) => (p.id === updated.id ? updated : p)));
      setIsPayoutOpen(false);
      setSelectedPartnerId("");
      setPayoutNote("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not record referral payout.");
    } finally {
      setSaving(false);
    }
  };

  const totalEarnedPaise = partners.reduce((s, p) => s + p.earnedPaise, 0);
  const totalPaidPaise = partners.reduce((s, p) => s + p.paidPaise, 0);
  const totalBalancePaise = partners.reduce((s, p) => s + p.balancePaise, 0);

  return (
    <AdminModulePage
      title="Referral partner commissions"
      description="Track client and partner referral shares, triggered strictly on realized payment collections."
      badge="MANAGEMENT / REFERRALS"
      stats={[
        { label: "Active Partners", value: String(partners.length) },
        { label: "Commission Earned", value: formatPaise(totalEarnedPaise) },
        { label: "Commission Paid Out", value: formatPaise(totalPaidPaise) },
        { label: "Pending Payout", value: formatPaise(totalBalancePaise), change: "To be settled" },
      ]}
    >
      <div className="space-y-4">
        {actionError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {actionError}
          </div>
        )}
        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">
            Commissions are accrued when client payments clear, protecting agency cash flow.
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPayoutOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs transition-colors"
            >
              <HandCoins size={14} className="text-emerald-600" /> Record Payout
            </button>
            <button
              onClick={() => setIsAddPartnerOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
            >
              <Plus size={14} /> Add Referral Partner
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B1F40]">Monthly referral earnings</h2>
            <p className="text-[11px] text-slate-500 mt-1">Eligible receipts accrue automatically; payouts remain administrator-controlled.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead><tr className="bg-slate-50 text-slate-500 font-bold text-[10px] uppercase"><th className="px-4 py-2">Month</th><th className="px-4 py-2 text-right">Earned</th><th className="px-4 py-2 text-right">Paid</th><th className="px-4 py-2 text-right">Pending</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySummary.length === 0 ? <tr><td colSpan={4} className="px-4 py-4 text-center text-slate-400">No eligible commission receipts yet.</td></tr> : monthlySummary.map((row) => <tr key={row.month}><td className="px-4 py-2 font-mono font-semibold">{row.month}</td><td className="px-4 py-2 text-right font-semibold text-emerald-700">{formatPaise(row.earnedPaise)}</td><td className="px-4 py-2 text-right text-slate-600">{formatPaise(row.paidPaise)}</td><td className="px-4 py-2 text-right font-bold text-amber-700">{formatPaise(row.pendingPaise)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>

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
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      Loading referral records...
                    </td>
                  </tr>
                ) : partners.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center space-y-3">
                      <p className="text-slate-500">No referral partners registered.</p>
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
                  partners.map((p) => (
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
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {p.balancePaise > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPartnerId(p.id);
                              setPayoutRupees(Math.round(p.balancePaise / 100));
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
      </div>

      {/* Add Partner Modal */}
      {isAddPartnerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Add Referral Partner</h3>
              <button
                type="button"
                onClick={() => setIsAddPartnerOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePartner} className="space-y-3.5 text-xs">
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

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddPartnerOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs"
                >
                  {saving ? "Saving…" : "Save Partner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payout Modal */}
      {isPayoutOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Record Referral Payout</h3>
              <button
                type="button"
                onClick={() => setIsPayoutOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordPayout} className="space-y-3.5 text-xs">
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
                    onChange={(e) => setPayoutMode(e.target.value as "UPI" | "BANK_TRANSFER" | "CASH")}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {orderPaymentMethods([{ value: "BANK_TRANSFER", label: "Bank Transfer / NEFT" }, { value: "UPI", label: "UPI" }, { value: "CASH", label: "Cash" }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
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

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPayoutOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs"
                >
                  {saving ? "Saving…" : "Confirm Settlement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
