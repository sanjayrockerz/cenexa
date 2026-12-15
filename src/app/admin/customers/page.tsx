"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import Link from "next/link";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { AdminFilterToolbar } from "@/components/admin/admin-filter-toolbar";
import { ConfirmActionDialog } from "@/components/admin/confirm-action-dialog";
import { useAdminRefresh } from "@/components/admin/use-admin-refresh";
import { downloadReport, type ReportFormat } from "@/lib/admin-controls/report-export";
import { CustomerEntity } from "@/types/admin";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  archiveCustomer,
  restoreCustomer,
  getCustomersForExport,
  getCustomerDirectoryMetrics,
  CustomerInput,
} from "@/lib/data/customers";
import { saveCustomFieldValues } from "@/lib/data/custom-fields";
import { DynamicCustomFields } from "@/components/admin/custom-fields/dynamic-custom-fields";
import { NumericInput } from "@/components/ui/numeric-input";
import { getReferralPartners, type ExtendedReferralPartnerEntity } from "@/lib/data/referrals";
import { normalizeAdminDateRange, type AdminDatePreset } from "@/lib/admin-controls/date-range";
import { customerCodeLabel } from "@/lib/admin-controls/display-labels";
import {
  Users,
  Eye,
  Edit2,
  Archive,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  X,
  Plus,
  Clock3,
} from "lucide-react";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [directoryMetrics, setDirectoryMetrics] = useState<{ total: number; active: number; newThisMonth: number; paymentPending: number } | null>(null);
  const [directoryMetricsError, setDirectoryMetricsError] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [query, setQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<"COMBINED" | "WEB_DEV" | "DIGITAL_MKT">("COMBINED");
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL">("ACTIVE");
  const [datePreset, setDatePreset] = useState<AdminDatePreset>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortField, setSortField] = useState<keyof CustomerEntity>("companyName");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerEntity | null>(null);
  const [isPending, startTransition] = useTransition();
  const [archiveTarget, setArchiveTarget] = useState<CustomerEntity | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [exportBusy, setExportBusy] = useState(false);

  // Form Fields
  const [companyName, setCompanyName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [businessDivisions, setBusinessDivisions] = useState<("WEB_DEV" | "DIGITAL_MKT")[]>(["WEB_DEV"]);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [referralPartners, setReferralPartners] = useState<ExtendedReferralPartnerEntity[]>([]);
  const [referrerCustomers, setReferrerCustomers] = useState<CustomerEntity[]>([]);
  const [acquisitionSource, setAcquisitionSource] = useState("DIRECT");
  const [referralPartnerId, setReferralPartnerId] = useState("");
  const [referralPartnerName, setReferralPartnerName] = useState("");
  const [referralPartnerPhone, setReferralPartnerPhone] = useState("");
  const [referralPartnerEmail, setReferralPartnerEmail] = useState("");
  const [referrerCustomerId, setReferrerCustomerId] = useState("");
  const [commissionType, setCommissionType] = useState<"PERCENTAGE" | "FLAT">("PERCENTAGE");
  const [commissionValue, setCommissionValue] = useState(10);
  const [commissionPolicy, setCommissionPolicy] = useState<"FIRST_ORDER" | "RECURRING" | "CAPPED">("FIRST_ORDER");
  const [commissionCapRupees, setCommissionCapRupees] = useState(50000);
  const [referralEffectiveFrom, setReferralEffectiveFrom] = useState("");
  const [referralEffectiveTo, setReferralEffectiveTo] = useState("");

  const dateRange = useMemo(() => { try { return normalizeAdminDateRange(datePreset, new Date(), { from: dateFrom, to: dateTo }); } catch { return {}; } }, [datePreset, dateFrom, dateTo]);
  const fetchCustomers = async () => {
    const res = await getCustomers({
      query,
      division: divisionFilter,
      status: statusFilter,
      page: currentPage,
      limit: 8,
      sortField,
      sortOrder,
      dateFrom: dateRange.from,
      dateTo: dateRange.to,
    });
    setCustomers(res.customers);
    setTotalCount(res.total);
    setTotalPages(res.totalPages);
  };

  useAdminRefresh(fetchCustomers);

  useEffect(() => {
    fetchCustomers();
  }, [query, divisionFilter, statusFilter, currentPage, sortField, sortOrder, dateRange]);

  useEffect(() => {
    if (!modalOpen) return;
    let active = true;
    Promise.all([
      getReferralPartners().catch(() => []),
      getCustomers({ status: "ACTIVE", limit: 100 }).catch(() => ({ customers: [] as CustomerEntity[] })),
    ]).then(([partners, directory]) => {
      if (!active) return;
      setReferralPartners(partners);
      setReferrerCustomers(directory.customers);
    });
    return () => { active = false; };
  }, [modalOpen]);

  useEffect(() => {
    setDirectoryMetrics(null);
    setDirectoryMetricsError(false);
    void getCustomerDirectoryMetrics(divisionFilter === "COMBINED" ? "COMBINED" : divisionFilter)
      .then(setDirectoryMetrics)
      .catch(() => setDirectoryMetricsError(true));
  }, [divisionFilter]);

  const openCreateModal = () => {
    setEditingCustomer(null);
    setCompanyName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setBillingAddress("");
    setGstin("");
    setBusinessDivisions(divisionFilter === "DIGITAL_MKT" ? ["DIGITAL_MKT"] : ["WEB_DEV"]);
    setNotes("");
    setAcquisitionSource("DIRECT");
    setReferralPartnerId("");
    setReferralPartnerName("");
    setReferralPartnerPhone("");
    setReferralPartnerEmail("");
    setReferrerCustomerId("");
    setCommissionType("PERCENTAGE");
    setCommissionValue(10);
    setCommissionPolicy("FIRST_ORDER");
    setCommissionCapRupees(50000);
    setReferralEffectiveFrom("");
    setReferralEffectiveTo("");
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (c: CustomerEntity, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCustomer(c);
    setCompanyName(c.companyName);
    setContactPerson(c.contactPerson);
    setPhone(c.phone);
    setEmail(c.email || "");
    setBillingAddress(c.billingAddress);
    setGstin(c.gstin || "");
    setBusinessDivisions(c.businessDivisions);
    setNotes(c.notes || "");
    setAcquisitionSource(c.acquisitionSource || "DIRECT");
    const existingReferral = referralPartners.find((p) => p.referredCustomerId === c.id);
    setReferralPartnerId(existingReferral?.id || "");
    setReferralPartnerName(existingReferral?.partnerName || "");
    setReferralPartnerPhone(existingReferral?.contactPhone || "");
    setReferralPartnerEmail(existingReferral?.contactEmail || "");
    setReferrerCustomerId(existingReferral?.referrerCustomerId || "");
    setCommissionType(existingReferral?.commissionType || "PERCENTAGE");
    setCommissionValue(existingReferral?.commissionValue || 10);
    setCommissionPolicy(existingReferral?.policyType || "FIRST_ORDER");
    setCommissionCapRupees(existingReferral?.capPaise ? existingReferral.capPaise / 100 : 50000);
    setReferralEffectiveFrom(existingReferral?.effectiveFrom || "");
    setReferralEffectiveTo(existingReferral?.effectiveTo || "");
    setFormError(null);
    setFormSuccess(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const input: CustomerInput = {
      companyName,
      contactPerson,
      phone,
      email,
      billingAddress,
      gstin: gstin.trim() || undefined,
      businessDivisions,
      status: editingCustomer ? editingCustomer.status : "ACTIVE",
      notes: notes.trim() || undefined,
      acquisitionSource,
      referralPartnerId: referralPartnerId || undefined,
      referralPartnerName: referralPartnerName.trim() || undefined,
      referralPartnerPhone: referralPartnerPhone.trim() || undefined,
      referralPartnerEmail: referralPartnerEmail.trim() || undefined,
      referrerCustomerId: referrerCustomerId || undefined,
      commissionType: acquisitionSource === "REFERRAL" ? commissionType : undefined,
      commissionValue: acquisitionSource === "REFERRAL" ? commissionValue : undefined,
      commissionPolicy: acquisitionSource === "REFERRAL" ? commissionPolicy : undefined,
      commissionCapPaise: acquisitionSource === "REFERRAL" && commissionPolicy === "CAPPED" ? Math.round(commissionCapRupees * 100) : undefined,
      referralEffectiveFrom: acquisitionSource === "REFERRAL" ? referralEffectiveFrom || undefined : undefined,
      referralEffectiveTo: acquisitionSource === "REFERRAL" ? referralEffectiveTo || undefined : undefined,
    };

    startTransition(async () => {
      if (editingCustomer) {
        const res = await updateCustomer(editingCustomer.id, input);
        if (!res.success) {
          setFormError(res.error || "Failed to update customer.");
        } else {
          if (Object.keys(customFields).length > 0) {
            await saveCustomFieldValues("CUSTOMER", editingCustomer.id, customFields);
          }
          setFormSuccess("Customer details updated successfully!");
          await fetchCustomers();
          setTimeout(() => setModalOpen(false), 600);
        }
      } else {
        const res = await createCustomer(input);
        if (!res.success) {
          setFormError(res.error || "Failed to create customer.");
        } else {
          if (res.customer?.id && Object.keys(customFields).length > 0) {
            await saveCustomFieldValues("CUSTOMER", res.customer.id, customFields);
          }
          setFormSuccess(`Customer ${res.customer?.code} created successfully!`);
          await fetchCustomers();
          setTimeout(() => setModalOpen(false), 600);
        }
      }
    });
  };

  const handleToggleArchive = async (c: CustomerEntity, e: React.MouseEvent) => {
    e.stopPropagation();
    if (c.status === "ACTIVE") {
      setArchiveError("");
      setArchiveTarget(c);
    } else {
      await restoreCustomer(c.id);
      await fetchCustomers();
    }
  };

  const confirmArchive = async (reason?: string) => {
    if (!archiveTarget || !reason || archiveBusy) return;
    setArchiveBusy(true);
    setArchiveError("");
    try {
      const result = await archiveCustomer(archiveTarget.id, reason);
      if (!result.success) { setArchiveError(result.error || "Could not archive the customer."); return; }
      setArchiveTarget(null);
      await fetchCustomers();
    } catch (error) {
      setArchiveError(error instanceof Error ? error.message : "Could not archive the customer.");
    } finally { setArchiveBusy(false); }
  };

  const exportFilteredCustomers = async (format: ReportFormat) => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
    const rows = await getCustomersForExport({ query, division: divisionFilter, status: statusFilter, dateFrom: dateRange.from, dateTo: dateRange.to });
      await downloadReport("cenexa-customers-filtered.csv", [
        ["Customer Code", "Company", "Contact", "Phone", "Email", "Division", "Status", "Registered"],
      ...rows.map((customer) => [customerCodeLabel(customer.code), customer.companyName, customer.contactPerson, customer.phone, customer.email, customer.businessDivisions.join(" / "), customer.status, customer.createdAt]),
      ], format);
    } catch (error) { setFormError(error instanceof Error ? error.message : "Customer export failed."); }
    finally { setExportBusy(false); }
  };

  const toggleDivision = (div: "WEB_DEV" | "DIGITAL_MKT") => {
    if (businessDivisions.includes(div)) {
      if (businessDivisions.length > 1) {
        setBusinessDivisions(businessDivisions.filter((d) => d !== div));
      }
    } else {
      setBusinessDivisions([...businessDivisions, div]);
    }
  };

  const stats = useMemo(() => [
    { label: "Total Customers", value: directoryMetrics ? String(directoryMetrics.total) : directoryMetricsError ? "Unavailable" : "—", description: "Registered customers in your business", tone: "blue" as const, icon: <Users size={22} /> },
    { label: "Active Customers", value: directoryMetrics ? String(directoryMetrics.active) : directoryMetricsError ? "Unavailable" : "—", description: "Currently engaged and transacting", tone: "green" as const, icon: <CheckCircle2 size={22} /> },
    { label: "New This Month", value: directoryMetrics ? String(directoryMetrics.newThisMonth) : directoryMetricsError ? "Unavailable" : "—", description: "Recently added customers", tone: "purple" as const, icon: <Plus size={23} /> },
    { label: "Payment Pending", value: directoryMetrics ? String(directoryMetrics.paymentPending) : directoryMetricsError ? "Unavailable" : "—", description: "Customers with outstanding invoices", tone: "orange" as const, icon: <Clock3 size={22} /> },
  ], [directoryMetrics, directoryMetricsError]);

  return (
    <AdminModulePage
      title="Customers"
      description="Manage customer relationships and business accounts."
      primaryActionLabel="Add Customer"
      onPrimaryAction={openCreateModal}
      stats={stats}
    >
      <div className="space-y-4">
        <AdminFilterToolbar
          search={query}
          onSearchChange={(value) => { setQuery(value); setCurrentPage(1); }}
          searchPlaceholder="Search name, customer code, phone or email..."
          datePreset={datePreset} onDatePresetChange={(value) => { setDatePreset(value); setCurrentPage(1); }} dateFrom={dateFrom} dateTo={dateTo} onDateFromChange={(value) => { setDateFrom(value); setCurrentPage(1); }} onDateToChange={(value) => { setDateTo(value); setCurrentPage(1); }}
          division={divisionFilter}
          onDivisionChange={(value) => { setDivisionFilter(value); setCurrentPage(1); }}
          status={statusFilter}
          statuses={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "ARCHIVED", label: "Archived" }]}
          onStatusChange={(value) => { setStatusFilter(value as "ACTIVE" | "INACTIVE" | "ARCHIVED" | "ALL"); setCurrentPage(1); }}
          onClear={() => { setQuery(""); setDivisionFilter("COMBINED"); setStatusFilter("ALL"); setDatePreset("ALL"); setDateFrom(""); setDateTo(""); setCurrentPage(1); }}
          onExport={(format) => void exportFilteredCustomers(format)}
          exportLabel={exportBusy ? "Preparing CSV…" : "Export CSV"}
        />

        {/* Customer Directory Table */}
        <div className="overflow-x-auto rounded-[12px] border border-[#e0e5f0] bg-white shadow-[0_6px_16px_rgba(38,56,104,.035)]">
          <table className="w-full min-w-[900px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-[#e7ebf3] bg-[#f6f8fd] text-[12px] font-bold text-[#273453]">
                <th className="px-4 py-3">Customer</th><th className="px-3 py-3">Contact</th><th className="px-3 py-3">Division</th><th className="px-3 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="space-y-3 py-12 text-center">
                    <p className="text-[#526182]">{query || divisionFilter !== "COMBINED" || statusFilter !== "ALL" ? "No customers match your filters." : "No customers yet."}</p>
                    <div>
                      <button
                        type="button"
                        onClick={() => (query || divisionFilter !== "COMBINED" || statusFilter !== "ALL") ? (setQuery(""), setDivisionFilter("COMBINED"), setStatusFilter("ALL"), setCurrentPage(1)) : setModalOpen(true)}
                        className="rounded-[10px] bg-[#155dfc] px-4 py-2 text-xs font-bold text-white shadow-sm"
                      >
                        {query || divisionFilter !== "COMBINED" || statusFilter !== "ALL" ? "Clear filters" : "+ Add Customer"}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                    onClick={() => window.location.href = `/admin/customers/${c.id}`}
                  >
                    <td className="px-4 py-3"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#dce9ff] text-xs font-extrabold text-[#155dfc]">{c.companyName.slice(0, 1).toUpperCase()}</span><span><span className="block font-bold text-[#172243]">{c.companyName}</span><span className="block text-[11px] text-[#667594]">{customerCodeLabel(c.code)}</span></span></div></td>
                    <td className="px-3 py-3 text-[#273453]"><div className="font-semibold">{c.contactPerson}</div><div className="mt-0.5 text-[11px] text-[#667594]">{c.phone}{c.email ? ` · ${c.email}` : ""}</div></td>
                    <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{c.businessDivisions.map((d) => <span key={d} className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${d === "WEB_DEV" ? "bg-blue-50 text-blue-700" : "bg-purple-50 text-purple-700"}`}>{d === "WEB_DEV" ? "Web Development" : "Digital Marketing"}</span>)}</div></td>
                    <td className="px-3 py-3"><span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${c.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : c.status === "INACTIVE" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{c.status === "ACTIVE" ? "Active" : c.status === "ARCHIVED" ? "Archived" : "Inactive"}</span></td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/admin/customers/${c.id}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#dbe2f0] text-slate-500 transition hover:border-[#155dfc] hover:text-[#155dfc]"
                          title="View Customer Profile"
                        >
                          <Eye size={13} />
                        </Link>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(c, e)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#dbe2f0] text-slate-500 transition hover:border-[#155dfc] hover:text-[#155dfc]"
                          title="Edit Customer"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleToggleArchive(c, e)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#dbe2f0] text-slate-500 transition hover:border-amber-400 hover:text-amber-600"
                          title={c.status === "ACTIVE" ? "Archive Customer" : "Restore Customer"}
                        >
                          {c.status === "ACTIVE" ? <Archive size={13} /> : <RefreshCw size={13} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
          <span>
            Showing {customers.length} of {totalCount} customers
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-bold text-[#0B1F40] px-1">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <AdminDialog open onClose={() => { if (!isPending) setModalOpen(false); }} size="large" label={editingCustomer ? "Edit customer" : "Add customer"}>
            <div className="admin-dialog__header">
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#246bfe]"><Users size={19} /></span>
                <div><h3 className="font-bold text-base text-[#17212b]">
                  {editingCustomer ? `Edit Customer (${customerCodeLabel(editingCustomer.code)})` : "Add Customer"}
                </h3><p className="mt-0.5 text-xs font-normal text-[#596777]">Register a new business account</p></div>
              </div>
              <button
                type="button"
                onClick={() => { if (!isPending) setModalOpen(false); }}
                disabled={isPending}
                aria-label="Close customer form"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="admin-dialog__form">
              <div className="admin-dialog__body text-xs">
              {formError && <div role="alert" className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"><AlertTriangle size={15} className="flex-shrink-0" /><span>{formError}</span></div>}
              {formSuccess && <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700"><CheckCircle2 size={15} className="flex-shrink-0" /><span>{formSuccess}</span></div>}
              <section className="admin-form-section">
                <h4 className="admin-form-section__title">01 — Customer information</h4>
                <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company / Brand Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ABC Technologies"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Primary Contact Person *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Arun Kumar"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address <span className="font-normal text-slate-400">(Optional)</span></label>
                  <input
                    type="email"
                    placeholder="arun@abctech.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98450 12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing & Tax Address *</label>
                <input
                  type="text"
                  required
                  placeholder="Office number, Tech Park, City, Pincode"
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
                  <input
                    type="text"
                    placeholder="29AAAAA0000A1Z5"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Business Division(s) *</label>
                  <div className="flex items-center gap-2 pt-1.5">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={businessDivisions.includes("WEB_DEV")}
                        onChange={() => toggleDivision("WEB_DEV")}
                        className="rounded text-[#124BFF]"
                      />
                      <span>Web Dev</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer ml-2">
                      <input
                        type="checkbox"
                        checked={businessDivisions.includes("DIGITAL_MKT")}
                        onChange={() => toggleDivision("DIGITAL_MKT")}
                        className="rounded text-[#124BFF]"
                      />
                      <span>Digital Mkt</span>
                    </label>
                  </div>
                </div>
              </div>
                </div>
              </section>

              <section className="admin-form-section">
                <h4 className="admin-form-section__title">02 — Customer acquisition</h4>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Acquisition Source *</label>
                  <select
                    required
                    value={acquisitionSource}
                    onChange={(e) => setAcquisitionSource(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="DIRECT">Direct</option>
                    <option value="REFERRAL">Referral</option>
                    <option value="WEBSITE">Website</option>
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="GOOGLE">Google</option>
                    <option value="COLD_OUTREACH">Cold Outreach</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                {acquisitionSource === "REFERRAL" && (
                  <div className="space-y-3 border-t border-slate-200 pt-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Referred By *</label>
                      <select
                        required
                        value={referralPartnerId ? `EXISTING:${referralPartnerId}` : "NEW"}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === "NEW") {
                            setReferralPartnerId("");
                            setReferralPartnerName("");
                            setReferralPartnerPhone("");
                            setReferralPartnerEmail("");
                          } else {
                            const id = value.replace("EXISTING:", "");
                            const partner = referralPartners.find((p) => p.id === id);
                            setReferralPartnerId(id);
                            setReferralPartnerName(partner?.partnerName || "");
                            setReferralPartnerPhone(partner?.contactPhone || "");
                            setReferralPartnerEmail(partner?.contactEmail || "");
                            setReferrerCustomerId(partner?.referrerCustomerId || "");
                            setCommissionType(partner?.commissionType || "PERCENTAGE");
                            setCommissionValue(partner?.commissionValue || 10);
                            setCommissionPolicy(partner?.policyType || "FIRST_ORDER");
                          }
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="NEW">Add new external referral partner</option>
                        {referralPartners.filter((p) => !p.referredCustomerId || p.referredCustomerId === editingCustomer?.id).map((p) => (
                          <option key={p.id} value={`EXISTING:${p.id}`}>{p.partnerName} — existing partner</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Existing customer as referrer (optional)</label>
                      <select value={referrerCustomerId} onChange={(e) => setReferrerCustomerId(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white">
                        <option value="">External person / no customer account</option>
                        {referrerCustomers.filter((c) => c.id !== editingCustomer?.id).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.companyName}</option>)}
                      </select>
                    </div>

                    {!referralPartnerId && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">External Partner Name *</label>
                          <input required value={referralPartnerName} onChange={(e) => setReferralPartnerName(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" placeholder="e.g. Karthik" />
                        </div>
                        <div />
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Commission Policy</label>
                        <select value={commissionPolicy} onChange={(e) => setCommissionPolicy(e.target.value as typeof commissionPolicy)} className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white">
                          <option value="FIRST_ORDER">First Order</option>
                          <option value="RECURRING">Recurring</option>
                          <option value="CAPPED">Capped</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Commission Type</label>
                        <select value={commissionType} onChange={(e) => setCommissionType(e.target.value as typeof commissionType)} className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white">
                          <option value="PERCENTAGE">Percentage</option>
                          <option value="FLAT">Fixed</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">{commissionType === "PERCENTAGE" ? "Commission (%)" : "Commission (₹)"}</label>
                        <NumericInput min={1} max={commissionType === "PERCENTAGE" ? 100 : undefined} value={commissionValue} onValueChange={setCommissionValue} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-right" />
                      </div>
                    </div>
                    {commissionPolicy === "CAPPED" && <div><label className="block font-semibold text-slate-700 mb-1">Commission Cap (₹)</label><NumericInput min={1} value={commissionCapRupees} onValueChange={setCommissionCapRupees} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" /></div>}
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block font-semibold text-slate-700 mb-1">Valid From</label><input type="date" value={referralEffectiveFrom} onChange={(e) => setReferralEffectiveFrom(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" /></div>
                      <div><label className="block font-semibold text-slate-700 mb-1">Valid Until</label><input type="date" value={referralEffectiveTo} onChange={(e) => setReferralEffectiveTo(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" /></div>
                    </div>
                    {!referralPartnerId && <div className="grid grid-cols-2 gap-3"><input placeholder="Partner phone (optional)" value={referralPartnerPhone} onChange={(e) => setReferralPartnerPhone(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" /><input type="email" placeholder="Partner email (optional)" value={referralPartnerEmail} onChange={(e) => setReferralPartnerEmail(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white" /></div>}
                  </div>
                )}
                </div>
              </section>

              <section className="admin-form-section">
              <h4 className="admin-form-section__title">03 — Additional information</h4>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Notes & Preferences</label>
                <textarea
                  rows={2}
                  placeholder="Key expectations, tech stack requirements, payment cycle..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-[#124BFF]"
                />
              </div>

              <DynamicCustomFields
                targetModule="CUSTOMER"
                entityId={editingCustomer?.id}
                values={customFields}
                onChange={setCustomFields}
              />
              </section>
              </div>
              <div className="admin-dialog__footer">
                <button
                  type="button"
                  onClick={() => { if (!isPending) setModalOpen(false); }}
                  disabled={isPending}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold disabled:opacity-50"
                >
                  {isPending ? "Saving..." : editingCustomer ? "Save Changes" : "Create Customer"}
                </button>
              </div>
            </form>
        </AdminDialog>
      )}
      <ConfirmActionDialog
        open={Boolean(archiveTarget)}
        action="Archive"
        recordName={archiveTarget?.companyName || "customer"}
        reference={archiveTarget ? `${archiveTarget.code} · ${archiveTarget.companyName}` : undefined}
        consequence="The customer will be hidden from active workflows. Their invoices, receipts, referral ledger, projects and audit history remain preserved."
        busy={archiveBusy}
        error={archiveError}
        onCancel={() => { if (!archiveBusy) setArchiveTarget(null); }}
        onConfirm={confirmArchive}
      />
    </AdminModulePage>
  );
}
