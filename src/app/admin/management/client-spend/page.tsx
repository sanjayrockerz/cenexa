"use client";

import { useState, useEffect, useRef } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { NumericInput } from "@/components/ui/numeric-input";
import { formatPaise, rupeesToPaise, ClientSpendEntity, CustomerEntity, InvoiceEntity } from "@/types/admin";
import {
  getClientSpends,
  recordClientSpend,
  markSpendReBilled,
  recordRecoverableReimbursement,
  type ExtendedClientSpendEntity,
} from "@/lib/data/client-spend";
import { getCustomers } from "@/lib/data/customers";
import { getInvoices } from "@/lib/data/invoices";
import { Plus, CheckCircle2, FileText, AlertTriangle, X, ArrowUpRight, Download } from "lucide-react";

export default function ClientSpendPage() {
  const recoveryRequestKey = useRef<string | null>(null);
  const [spends, setSpends] = useState<ExtendedClientSpendEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [invoices, setInvoices] = useState<InvoiceEntity[]>([]);
  const [rebillSpendId, setRebillSpendId] = useState<string | null>(null);
  const [rebillInvoiceId, setRebillInvoiceId] = useState<string>("");
  const [recoverySpend, setRecoverySpend] = useState<ExtendedClientSpendEntity | null>(null);
  const [recoveryRupees, setRecoveryRupees] = useState(0);
  const [recoveryNote, setRecoveryNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [fundingFilter, setFundingFilter] = useState<"ALL" | "PASS_THROUGH_FUND" | "RECOVERABLE_POST_PAY">("ALL");

  // Record Spend Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [spendDate, setSpendDate] = useState("");
  const [platformVendor, setPlatformVendor] = useState("Meta Ads Manager");
  const [description, setDescription] = useState("");
  const [amountRupees, setAmountRupees] = useState(25000);
  const [fundingType, setFundingType] = useState<"PASS_THROUGH_FUND" | "RECOVERABLE_POST_PAY">("PASS_THROUGH_FUND");
  const [depositedRupees, setDepositedRupees] = useState(50000);
  const [receiptRef, setReceiptRef] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [savingSpend, setSavingSpend] = useState(false);

  const handleViewReceipt = async (path: string) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/client-spend/receipt?path=${encodeURIComponent(path)}`);
      const json = (await res.json()) as { signedUrl?: string; error?: string };
      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error || "Unable to open receipt.");
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to load receipt.");
    }
  };

  const loadData = async () => {
    const [sp, custs, invs] = await Promise.all([
      getClientSpends(),
      getCustomers(),
      getInvoices(),
    ]);
    setSpends(sp);
    setCustomers(custs.customers);
    setInvoices(invs);
    const requestedCustomerId = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("customerId")
      : null;
    const requestedCustomer = requestedCustomerId
      ? custs.customers.find((customer) => customer.id === requestedCustomerId)
      : undefined;
    if (requestedCustomer) {
      setCustomerId(requestedCustomer.id);
      setCustomerName(requestedCustomer.companyName);
    } else if (custs.customers.length > 0 && !customerId) {
      setCustomerId(custs.customers[0].id);
      setCustomerName(custs.customers[0].companyName);
    }
    if (invs.length > 0 && !rebillInvoiceId) {
      setRebillInvoiceId(invs[0].id);
    }
  };

  useEffect(() => {
    loadData();
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qCus = sp.get("customerId");
      const qAct = sp.get("action");
      if (qCus) {
        setCustomerId(qCus);
        if (qAct === "funds") setFundingType("PASS_THROUGH_FUND");
        if (qAct === "spend") setFundingType("RECOVERABLE_POST_PAY");
        setIsModalOpen(true);
      }
    }
  }, []);

  const handleRecordSpend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !projectName || amountRupees <= 0 || savingSpend) return;
    setSavingSpend(true);
    setActionError(null);
    try {
      let receiptPath: string | undefined;
      if (receiptFile) {
        const fd = new FormData();
        fd.append("file", receiptFile);
        const upRes = await fetch("/api/admin/client-spend/receipt", {
          method: "POST",
          body: fd,
        });
        const upJson = (await upRes.json()) as { path?: string; error?: string };
        if (!upRes.ok || !upJson.path) {
          throw new Error(upJson.error || "Receipt upload failed.");
        }
        receiptPath = upJson.path;
      }

      await recordClientSpend({
        customerId,
        customerName,
        projectName,
        spendDate: spendDate || new Date().toISOString().split("T")[0],
        platformVendor,
        description,
        amountPaise: rupeesToPaise(amountRupees),
        fundingType,
        budgetDepositedPaise: fundingType === "PASS_THROUGH_FUND" ? rupeesToPaise(depositedRupees) : 0,
        receiptRef: receiptRef || undefined,
        receiptPath,
      });

      setIsModalOpen(false);
      setDescription("");
      setReceiptRef("");
      setReceiptFile(null);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to record spend.");
    } finally {
      setSavingSpend(false);
    }
  };

  const handleMarkReBilled = async (spendId: string) => {
    setActionError(null);
    if (invoices.length === 0) {
      setActionError("Create an invoice for this customer first before linking a re-bill.");
      return;
    }
    setRebillSpendId(spendId);
    if (!rebillInvoiceId && invoices[0]) {
      setRebillInvoiceId(invoices[0].id);
    }
  };

  const confirmReBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rebillSpendId || !rebillInvoiceId) return;
    setActionError(null);
    try {
      await markSpendReBilled(rebillSpendId, rebillInvoiceId);
      setRebillSpendId(null);
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to link re-billed invoice.");
    }
  };

  const confirmRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverySpend || recoveryRupees <= 0) return;
    setActionError(null);
    try {
      await recordRecoverableReimbursement({
        spendId: recoverySpend.id,
        amountPaise: rupeesToPaise(recoveryRupees),
        referenceNote: recoveryNote || undefined,
        idempotencyKey: recoveryRequestKey.current || (recoveryRequestKey.current = crypto.randomUUID()),
      });
      recoveryRequestKey.current = null;
      setRecoverySpend(null);
      setRecoveryNote("");
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to record recovery.");
    }
  };

  const filteredSpends = spends.filter((s) => {
    if (fundingFilter === "ALL") return true;
    return s.fundingType === fundingFilter;
  });

  const passThroughSpends = spends.filter((s) => s.fundingType === "PASS_THROUGH_FUND");
  const totalDepositedPaise = passThroughSpends.reduce((s, item) => s + (item.budgetDepositedPaise || 0), 0);
  const totalPassThroughSpentPaise = passThroughSpends.reduce((s, item) => s + (item.amountPaise || item.amountSpentPaise || 0), 0);
  const remainingClientFundPaise = Math.max(0, totalDepositedPaise - totalPassThroughSpentPaise);

  const recoverableSpends = spends.filter((s) => s.fundingType === "RECOVERABLE_POST_PAY" && s.status === "ACTIVE");
  const totalRecoverablePaise = recoverableSpends.reduce((s, item) => s + (item.amountPaise || item.amountSpentPaise || 0), 0);

  return (
    <AdminModulePage
      title="Client advertising &amp; project funds"
      description="Track pass-through client ad budgets and recoverable out-of-pocket expenses without revenue distortion."
      badge="MANAGEMENT / CLIENT SPEND"
      stats={[
        { label: "Active Client Funds", value: formatPaise(remainingClientFundPaise), change: "Pass-through balance" },
        { label: "Spent from Client Fund", value: formatPaise(totalPassThroughSpentPaise) },
        { label: "Recoverable Out-of-Pocket", value: formatPaise(totalRecoverablePaise), change: "To be re-billed" },
        { label: "Total Tracked Spends", value: String(spends.length) },
      ]}
    >
      <div className="space-y-4">
        {/* Info Banner per Requirements Section 15 */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-blue-900 text-xs">
          <span>
            <strong>Accounting Rule (Section 15):</strong> Pass-through client funds are tracked separately without inflating agency revenue. Recoverable expenses paid by Cenexa can be directly re-billed on the next tax invoice.
          </span>
        </div>

        {/* Action and Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(["ALL", "PASS_THROUGH_FUND", "RECOVERABLE_POST_PAY"] as const).map((ft) => (
              <button
                key={ft}
                onClick={() => setFundingFilter(ft)}
                className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-all ${
                  fundingFilter === ft
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {ft === "ALL"
                  ? "All Spends"
                  : ft === "PASS_THROUGH_FUND"
                  ? "Pass-through Funds"
                  : "Recoverable Post-pay"}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
          >
            <Plus size={14} /> Record Client Spend
          </button>
        </div>

        {/* Spends Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Spend Code</th>
                  <th className="py-2.5 px-3">Client &amp; Project</th>
                  <th className="py-2.5 px-3">Platform / Vendor</th>
                  <th className="py-2.5 px-3">Funding Model</th>
                  <th className="py-2.5 px-3 text-right">Budget Deposited</th>
                  <th className="py-2.5 px-3 text-right">Amount Spent</th>
                  <th className="py-2.5 px-3 text-right">Fund Balance / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSpends.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center space-y-3">
                      <p className="text-slate-500">No spend entries found.</p>
                      <div>
                        <button
                          type="button"
                          onClick={() => setIsModalOpen(true)}
                          className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                        >
                          + Record First Client Spend
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredSpends.map((s) => {
                    const spentAmount = s.amountPaise ?? s.amountSpentPaise ?? 0;
                    const balancePaise = Math.max(0, (s.budgetDepositedPaise || 0) - spentAmount);

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-blue-700">{s.spendCode}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{s.customerName}</div>
                          {s.projectName && <div className="text-[11px] text-slate-500">{s.projectName}</div>}
                          {s.spendDate && <div className="text-[10px] text-slate-400">{s.spendDate}</div>}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{s.platformVendor}</div>
                          {s.description && <div className="text-[10px] text-slate-400 max-w-xs truncate">{s.description}</div>}
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {s.receiptRef && (
                              <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                Ref: {s.receiptRef}
                              </span>
                            )}
                            {s.receiptPath && (
                              <button
                                type="button"
                                onClick={() => handleViewReceipt(s.receiptPath!)}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#124BFF] hover:underline"
                              >
                                <Download size={10} /> View Receipt
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              s.fundingType === "PASS_THROUGH_FUND"
                                ? "bg-blue-50 text-[#124BFF] border border-blue-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {s.fundingType === "PASS_THROUGH_FUND"
                              ? "Pass-through Fund"
                              : "Re-billable Post-pay"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-700">
                          {s.fundingType === "PASS_THROUGH_FUND" ? formatPaise(s.budgetDepositedPaise || 0) : "—"}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-rose-600 font-bold">
                          {formatPaise(spentAmount)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          {s.fundingType === "PASS_THROUGH_FUND" ? (
                            <span className="font-extrabold text-emerald-700 tabular-nums">
                              {formatPaise(balancePaise)}
                            </span>
                          ) : s.status === "SETTLED" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <CheckCircle2 size={12} /> Settled ({s.reBilledInvoiceNumber || "Re-billed"})
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              {s.status === "RE_BILLED" ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                  {s.reBilledInvoiceNumber || "Re-billed"} • Rem: {formatPaise(s.remainingRecoverablePaise)}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleMarkReBilled(s.id)}
                                  className="px-2 py-1 rounded bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-[10px] cursor-pointer"
                                >
                                  Add to Invoice
                                </button>
                              )}
                              {s.remainingRecoverablePaise > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRecoverySpend(s);
                                    setRecoveryRupees(s.remainingRecoverablePaise / 100);
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                                >
                                  Recover
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Record Spend Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Record Client Spend Entry</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordSpend} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Client Business *</label>
                  <select
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      const c = customers.find((cust) => cust.id === e.target.value);
                      if (c) setCustomerName(c.companyName);
                    }}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.code || c.customerCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Project Name *</label>
                  <input
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Meta Ads & Reels Retainer"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Platform / Vendor</label>
                  <select
                    value={platformVendor}
                    onChange={(e) => setPlatformVendor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="Meta Ads Manager">Meta Ads Manager</option>
                    <option value="Google Ads & Search">Google Ads &amp; Search</option>
                    <option value="LinkedIn Ads">LinkedIn Ads</option>
                    <option value="AWS / Cloudflare Hosting">AWS / Cloudflare Hosting</option>
                    <option value="Domain Registrar">Domain Registrar</option>
                    <option value="Stock Media & Fonts">Stock Media &amp; Fonts</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Spend Date</label>
                  <input
                    type="date"
                    value={spendDate}
                    onChange={(e) => setSpendDate(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Funding Model</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFundingType("PASS_THROUGH_FUND")}
                    className={`p-2.5 rounded-lg border text-left ${
                      fundingType === "PASS_THROUGH_FUND"
                        ? "border-[#124BFF] bg-blue-50/50 text-blue-900 font-bold"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="text-xs">Pass-through Client Fund</div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      Client gave budget upfront; not agency revenue
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFundingType("RECOVERABLE_POST_PAY")}
                    className={`p-2.5 rounded-lg border text-left ${
                      fundingType === "RECOVERABLE_POST_PAY"
                        ? "border-[#124BFF] bg-blue-50/50 text-blue-900 font-bold"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="text-xs">Recoverable Post-pay</div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                      Cenexa pays first; re-billed on next invoice
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Amount Spent (₹) *</label>
                  <NumericInput
                    min={1}
                    required
                    value={amountRupees}
                    onValueChange={setAmountRupees}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right font-bold text-rose-600"
                  />
                </div>
                {fundingType === "PASS_THROUGH_FUND" ? (
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Total Deposited by Client (₹)</label>
                    <NumericInput
                      min={amountRupees}
                      value={depositedRupees}
                      onValueChange={setDepositedRupees}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-right font-bold text-emerald-600"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Receipt / Invoice Ref</label>
                    <input
                      type="text"
                      value={receiptRef}
                      onChange={(e) => setReceiptRef(e.target.value)}
                      placeholder="e.g. GOOG-INV-99201"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">External Receipt / Invoice Ref</label>
                  <input
                    type="text"
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    placeholder="e.g. GOOG-INV-99201"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Attach Bill / Receipt (PDF/Image, max 15 MB)</label>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold file:text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Nov Diwali Reels ad campaign spend across Bangalore & Mumbai"
                  className="w-full rounded-lg border border-slate-200 p-2.5"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs"
                >
                  Save Spend Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {actionError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs shadow-lg">
          {actionError}
        </div>
      )}

      {rebillSpendId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Link Re-Billed Invoice</h3>
              <button type="button" onClick={() => setRebillSpendId(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={confirmReBill} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Select Persisted Invoice *</label>
                <select
                  required
                  value={rebillInvoiceId}
                  onChange={(e) => setRebillInvoiceId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                >
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.customerName} ({formatPaise(inv.totalPaise)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRebillSpendId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold"
                >
                  Confirm Re-Billed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {recoverySpend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0B1F40]">Record Recoverable Reimbursement</h3>
              <button type="button" onClick={() => setRecoverySpend(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={confirmRecovery} className="space-y-3 text-xs">
              <p className="text-slate-500">
                Remaining recoverable balance:{" "}
                <strong className="text-[#0B1F40]">{formatPaise(recoverySpend.remainingRecoverablePaise)}</strong>
              </p>
              <NumericInput
                required
                min={1}
                max={recoverySpend.remainingRecoverablePaise / 100}
                value={recoveryRupees}
                onValueChange={setRecoveryRupees}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                placeholder="Reimbursement reference / UTR"
                value={recoveryNote}
                onChange={(e) => setRecoveryNote(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecoverySpend(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold">
                  Confirm Recovery
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
