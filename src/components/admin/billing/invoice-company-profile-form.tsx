"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { updateAgencySettings } from "@/lib/data/settings";
import type { AgencySettingsEntity } from "@/types/admin";

type CompanyFields = {
  companyName: string;
  legalName: string;
  gstin: string;
  registeredAddress: string;
  phone: string;
  bankAccountHolder: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
};

const fieldClass = "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 focus:border-[#124BFF] focus:outline-none focus:ring-2 focus:ring-[#124BFF]/15";

export function InvoiceCompanyProfileForm({ settings }: { settings: AgencySettingsEntity }) {
  const [form, setForm] = useState<CompanyFields>({
    companyName: settings.companyName || "Cenexa Systems",
    legalName: settings.legalName && settings.legalName !== settings.companyName ? settings.legalName : "",
    gstin: settings.gstin || "",
    registeredAddress: settings.registeredAddress || settings.address || "",
    phone: settings.phone || "",
    bankAccountHolder: settings.bankAccountHolder || "",
    bankName: settings.bankName || "",
    accountNumber: settings.accountNumber || "",
    ifscCode: settings.ifscCode || "",
    upiId: settings.upiId || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const set = (key: keyof CompanyFields, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSaved(false);

    const bankAccount = [form.bankAccountHolder, form.bankName, form.accountNumber, form.ifscCode];
    if (bankAccount.some((value) => value.trim()) && bankAccount.some((value) => !value.trim())) {
      setError("Complete account holder, bank name, account number and IFSC together, or clear all four fields.");
      return;
    }
    if (form.ifscCode.trim() && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(form.ifscCode.trim())) {
      setError("Enter a valid IFSC code.");
      return;
    }
    if (form.gstin.trim() && !/^\d{2}[A-Z0-9]{13}$/i.test(form.gstin.trim())) {
      setError("Enter a valid 15-character GSTIN, or leave it empty until the owner confirms it.");
      return;
    }
    if (!form.companyName.trim()) {
      setError("Enter the company display name.");
      return;
    }

    setSaving(true);
    try {
      await updateAgencySettings({
        companyName: form.companyName.trim(),
        legalName: form.legalName.trim(),
        gstin: form.gstin.trim().toUpperCase(),
        registeredAddress: form.registeredAddress.trim(),
        phone: form.phone.trim(),
        bankAccountHolder: form.bankAccountHolder.trim(),
        bankName: form.bankName.trim(),
        accountNumber: form.accountNumber.trim(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
        upiId: form.upiId.trim(),
      });
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Company invoice details could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Company details</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">New invoices read these saved values when they are issued. Updates apply to future documents and do not alter previously issued invoice snapshots. Leave unconfirmed legal and tax details blank.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Company display name
            <input autoComplete="organization" value={form.companyName} onChange={(event) => set("companyName", event.target.value)} className={fieldClass} required />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Registered legal name <span className="font-normal text-slate-500">(optional)</span>
            <input autoComplete="organization" value={form.legalName} onChange={(event) => set("legalName", event.target.value)} className={fieldClass} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            GSTIN <span className="font-normal text-slate-500">(optional)</span>
            <input autoCapitalize="characters" autoComplete="off" value={form.gstin} onChange={(event) => set("gstin", event.target.value.toUpperCase())} className={`${fieldClass} uppercase`} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Official contact number <span className="font-normal text-slate-500">(optional)</span>
            <input autoComplete="tel" value={form.phone} onChange={(event) => set("phone", event.target.value)} className={fieldClass} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
            Registered business address <span className="font-normal text-slate-500">(optional)</span>
            <textarea autoComplete="street-address" value={form.registeredAddress} onChange={(event) => set("registeredAddress", event.target.value)} className="min-h-24 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 focus:border-[#124BFF] focus:outline-none focus:ring-2 focus:ring-[#124BFF]/15" />
          </label>
        </div>
        <p className="text-xs leading-5 text-slate-600">Public contact email is managed centrally as cenexasystems@gmail.com and is not changed from this invoice profile.</p>
      </section>

      <section className="space-y-4 border-t border-slate-200 pt-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Company payment details</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">Only real owner-approved payment information is saved or printed on issued invoices. Sample values appear in the unissued preview only.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Account holder
            <input autoComplete="name" value={form.bankAccountHolder} onChange={(event) => set("bankAccountHolder", event.target.value)} className={fieldClass} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Bank name
            <input autoComplete="organization" value={form.bankName} onChange={(event) => set("bankName", event.target.value)} className={fieldClass} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            Account number
            <input inputMode="numeric" autoComplete="off" value={form.accountNumber} onChange={(event) => set("accountNumber", event.target.value)} className={fieldClass} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            IFSC
            <input autoCapitalize="characters" autoComplete="off" value={form.ifscCode} onChange={(event) => set("ifscCode", event.target.value.toUpperCase())} className={`${fieldClass} uppercase`} />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
            UPI ID <span className="font-normal text-slate-500">(optional)</span>
            <input autoComplete="off" value={form.upiId} onChange={(event) => set("upiId", event.target.value)} className={fieldClass} />
          </label>
        </div>
        <p className="text-xs leading-5 text-slate-600">A bank transfer listing requires all four bank fields. UPI can be saved separately. Leave unconfirmed payment details empty. Invoice issuance remains available and will omit this section until real details are configured.</p>
      </section>

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
      {saved && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Company invoice profile saved. Future documents will use these saved details.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#124BFF] px-4 text-sm font-semibold text-white disabled:opacity-60">
          <Save size={16} /> {saving ? "Saving…" : "Save invoice profile"}
        </button>
        <span className="text-xs text-slate-500">Changes are recorded in administrator audit history.</span>
      </div>
    </form>
  );
}
