"use client";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { getAgencySettings, updateAgencySettings } from "@/lib/data/settings";
import { CheckCircle2, Save, Building, CreditCard, Bell, Hash } from "lucide-react";
import { CustomFieldsManager } from "@/components/admin/settings/custom-fields-manager";
import { NumericInput } from "@/components/ui/numeric-input";

export default function SettingsPage() {
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form State
  const [companyName, setCompanyName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [gstin, setGstin] = useState("");
  const [addressState, setAddressState] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [invoicePrefix, setInvoicePrefix] = useState("");
  const [customerPrefix, setCustomerPrefix] = useState("");
  const [workerPrefix, setWorkerPrefix] = useState("");
  const [gstEnabled, setGstEnabled] = useState(true);
  const [defaultGstRate, setDefaultGstRate] = useState(18);
  const [reminderLeadDays, setReminderLeadDays] = useState(2);
  const [overdueEscalationDays, setOverdueEscalationDays] = useState(35);
  const [popupAlarmEnabled, setPopupAlarmEnabled] = useState(true);
  const [soundAlarmEnabled, setSoundAlarmEnabled] = useState(true);
  const [otpTimeoutMinutes, setOtpTimeoutMinutes] = useState(15);
  const [logoPath, setLogoPath] = useState<string | undefined>(undefined);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const loadSettings = async () => {
    try {
      const data = await getAgencySettings();
      setCompanyName(data.companyName);
      setLegalName(data.legalName || data.companyName);
      setGstin(data.gstin);
      setAddressState(data.addressState || "");
      setEmail(data.email || "");
      setPhone(data.phone || "");
      setAddress(data.address || "");
      setBankAccountHolder(data.bankAccountHolder || "");
      setBankName(data.bankName || "");
      setAccountNumber(data.accountNumber || "");
      setIfscCode(data.ifscCode || "");
      setUpiId(data.upiId || "");
      setInvoicePrefix(data.invoicePrefix || "INV-2026-");
      setCustomerPrefix(data.customerPrefix || "CUS");
      setWorkerPrefix(data.workerPrefix || "WRK-");
      setGstEnabled(data.gstEnabled ?? true);
      setDefaultGstRate(data.defaultGstRate || 18);
      setReminderLeadDays(data.reminderLeadDays || 2);
      setOverdueEscalationDays(data.overdueEscalationDays || 35);
      setPopupAlarmEnabled(Boolean(data.popupAlarmEnabled));
      setSoundAlarmEnabled(Boolean(data.soundAlarmEnabled));
      setOtpTimeoutMinutes(data.otpTimeoutMinutes || 15);
      setLogoPath(data.logoPath);
      if (data.logoPath) {
        void fetch("/api/admin/settings/logo")
          .then(async (res) => ({ ok: res.ok, data: (await res.json()) as { signedUrl?: string | null } }))
          .then(({ ok, data: j }) => {
            if (ok && j.signedUrl) setLogoPreviewUrl(j.signedUrl);
          })
          .catch(() => undefined);
      }
    } catch {
      // Fallback
    }
  };

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    setSaveError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/settings/logo", { method: "POST", body: fd });
      const j = (await res.json()) as { logoPath?: string; error?: string };
      if (!res.ok || !j.logoPath) throw new Error(j.error || "Logo upload failed.");
      setLogoPath(j.logoPath);
      const prevRes = await fetch("/api/admin/settings/logo");
      const prevJ = (await prevRes.json()) as { signedUrl?: string | null };
      if (prevRes.ok && prevJ.signedUrl) setLogoPreviewUrl(prevJ.signedUrl);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to upload company logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await updateAgencySettings({
        companyName,
        legalName,
        gstin,
        addressState,
        email,
        phone,
        address,
        bankAccountHolder,
        bankName,
        accountNumber,
        ifscCode,
        upiId,
        invoicePrefix,
        customerPrefix,
        workerPrefix,
        gstEnabled,
        defaultGstRate,
        reminderLeadDays,
        overdueEscalationDays,
        popupAlarmEnabled,
        soundAlarmEnabled,
        otpTimeoutMinutes,
        logoPath,
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save workspace settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModulePage
      title="Admin workspace settings"
      description="Configure invoice numbering series, reminder lead days, GST masters, bank settlement details and alarm rules."
      badge="SYSTEM / SETTINGS"
      stats={[
        { label: "Invoice Series", value: invoicePrefix || "INV-2026-" },
        { label: "Default GST Rate", value: `${defaultGstRate}.00%` },
        { label: "Reminder Lead", value: `${reminderLeadDays} Days Before` },
        { label: "OTP Session Time", value: `${otpTimeoutMinutes} Mins` },
      ]}
    >
      <div className="space-y-6 text-xs max-w-3xl">
        {saveError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-semibold">
            {saveError}
          </div>
        )}

        {/* Success Banner */}
        {saveSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 font-semibold animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>Workspace preferences saved successfully across all admin modules.</span>
            </div>
          </div>
        )}

        {/* Database RLS Protocol Notice */}
        <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl flex items-center justify-between text-blue-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-[#124BFF]" />
            <span>
              <strong>PostgreSQL Schema &amp; Storage:</strong> Configured via migrations with default-deny RLS active.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-blue-100 text-[#124BFF] px-2 py-0.5 rounded font-bold">
            RLS ACTIVE
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Section 1: Agency Legal & Billing Profile */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-[#0B1F40] uppercase tracking-wider text-xs pb-2 border-b border-slate-100">
              <Building size={15} className="text-[#124BFF]" />
              <span>1. Agency Legal &amp; Billing Profile</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Display Company Name *</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Legal Registered Name *</label>
                <input
                  type="text"
                  required
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">GSTIN Number</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">State / Place of Supply</label>
                <input
                  type="text"
                  value={addressState}
                  onChange={(e) => setAddressState(e.target.value)}
                  placeholder="e.g. Karnataka"
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              {logoPreviewUrl && (
                <img
                  src={logoPreviewUrl}
                  alt="Company Logo"
                  className="h-10 w-10 rounded-lg object-contain border border-slate-200 bg-white p-1"
                />
              )}
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Company Logo (PNG/JPEG, max 5 MB)</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={uploadingLogo}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                  }}
                  className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Official Billing Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Billing Contact Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-semibold mb-1">Registered Business Address</label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-200 p-2.5 bg-white"
              />
            </div>
          </div>

          {/* Section 2: Bank & UPI Settlement Details */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-[#0B1F40] uppercase tracking-wider text-xs pb-2 border-b border-slate-100">
              <CreditCard size={15} className="text-[#124BFF]" />
              <span>2. Bank Settlement &amp; Inward UPI Details</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Bank Account Holder</label>
                <input
                  type="text"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Bank Account Number</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">IFSC Code</label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">UPI VPA / QR ID</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Invoicing Series & Numbering */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-[#0B1F40] uppercase tracking-wider text-xs pb-2 border-b border-slate-100">
              <Hash size={15} className="text-[#124BFF]" />
              <span>3. Invoicing Series &amp; Code Formats</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Tax Invoice Prefix</label>
                <input
                  type="text"
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Customer Code Prefix</label>
                <input
                  type="text"
                  value={customerPrefix}
                  onChange={(e) => setCustomerPrefix(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
                <p className="mt-1 text-[10px] text-slate-500">New customer codes use this prefix and an atomic sequence, such as CUS001. Existing codes stay unchanged.</p>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Worker Code Prefix</label>
                <input
                  type="text"
                  value={workerPrefix}
                  onChange={(e) => setWorkerPrefix(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="rounded border-slate-300"
                />
                GST Registration Active
              </label>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Default GST Rate (%)</label>
                <NumericInput
                  step={0.5}
                  value={defaultGstRate}
                  onValueChange={setDefaultGstRate}
                  className="w-32 h-9 rounded-lg border border-slate-200 px-3 bg-white text-right"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Due Date Alarm Rules & Notifications */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-[#0B1F40] uppercase tracking-wider text-xs pb-2 border-b border-slate-100">
              <Bell size={15} className="text-[#124BFF]" />
              <span>4. Due Date Alarm Rules (Section 9 &amp; 16)</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Advance &amp; Payment Lead Notice</label>
                <select
                  value={reminderLeadDays}
                  onChange={(e) => setReminderLeadDays(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value={1}>1 Day Before Due Date</option>
                  <option value={2}>2 Days Before Due Date (Default)</option>
                  <option value={3}>3 Days Before Due Date</option>
                  <option value={5}>5 Days Before Due Date</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Visual Pop-up Notifications</label>
                <select
                  value={popupAlarmEnabled ? "true" : "false"}
                  onChange={(e) => setPopupAlarmEnabled(e.target.value === "true")}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value="true">Enabled (Right-corner pop-up)</option>
                  <option value="false">Disabled (Silent Notification Bell Only)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Audio Chime Alarm</label>
                <select
                  value={soundAlarmEnabled ? "true" : "false"}
                  onChange={(e) => setSoundAlarmEnabled(e.target.value === "true")}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value="true">Audio Chime Enabled</option>
                  <option value="false">Muted / Visual Only</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Confidential Screen OTP Timeout</label>
                <select
                  value={otpTimeoutMinutes}
                  onChange={(e) => setOtpTimeoutMinutes(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                >
                  <option value={15}>15 Minutes (Recommended)</option>
                  <option value={30}>30 Minutes</option>
                  <option value={60}>60 Minutes</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Overdue escalation threshold (days after invoice due date)</label>
                <NumericInput integerOnly min={1} max={365} value={overdueEscalationDays} onValueChange={setOverdueEscalationDays} className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white" />
                <p className="mt-1 text-[11px] text-slate-500">Unpaid invoices are marked escalated once this many calendar days have passed after their due date. Default: 35 days.</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
            >
              <Save size={14} /> Save Preferences
            </button>
          </div>
        </form>
      </div>

      <div className="max-w-4xl mt-6">
        <CustomFieldsManager />
      </div>
    </AdminModulePage>
  );
}
