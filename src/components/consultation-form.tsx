"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { useWhatsAppNumber } from "./use-whatsapp-number";
import { buildConsultationWhatsAppMessage, buildWhatsAppUrl, formatSubmissionTimeIST } from "@/lib/whatsapp";
import { SubmissionSuccessDialog } from "@/components/public/submission-success-dialog";

const SERVICES_LIST = [
  "Website Development",
  "Custom Software",
  "Billing Software",
  "AI Automation",
  "WhatsApp Chatbot",
  "Meta Advertising",
] as const;

const COUNTRY_CODES = [
  { code: "+91", label: "+91 (India)" },
  { code: "+65", label: "+65 (Singapore)" },
  { code: "+60", label: "+60 (Malaysia)" },
  { code: "+66", label: "+66 (Thailand)" },
  { code: "+94", label: "+94 (Sri Lanka)" },
  { code: "+1",  label: "+1 (USA / Canada)" },
  { code: "+971", label: "+971 (UAE)" },
  { code: "+965", label: "+965 (Kuwait)" },
  { code: "+974", label: "+974 (Qatar)" },
  { code: "+61", label: "+61 (Australia)" },
  { code: "+44", label: "+44 (UK)" },
];

const COUNTRIES = [
  "India",
  "Singapore",
  "Malaysia",
  "Thailand",
  "Sri Lanka",
  "USA",
  "Canada",
  "Africa",
  "UAE",
  "Kuwait",
  "Qatar",
  "Australia",
  "United Kingdom",
  "Other",
];

const BUDGET_RANGES = [
  "To be discussed",
  "Under $5,000",
  "$5,000 – $15,000",
  "$15,000 – $50,000",
  "$50,000+",
];

export function ConsultationForm() {
  const whatsappNumber = useWhatsAppNumber();
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("India");
  const [budget, setBudget] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>(["Website Development"]);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedInquiry, setSavedInquiry] = useState<{ reference: string; name: string; company?: string; email: string; service: string; requirements: string; createdAt: string } | null>(null);
  const submissionId = useRef("");
  const submittingRef = useRef(false);

  const toggleService = (srv: string) => {
    setSelectedServices((prev) => prev.includes(srv) ? prev.filter((s) => s !== srv) : [...prev, srv]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    // Strict validation
    if (!fullName.trim()) {
      setError("Please provide your full name.");
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    const cleanPhone = phone.trim();
    if (!cleanPhone || !/^\+?[\d\s().-]{7,24}$/.test(cleanPhone)) {
      setError("Please enter a valid phone number.");
      return;
    }

    if (!country) {
      setError("Please select your country.");
      return;
    }

    if (selectedServices.length === 0) {
      setError("Please select at least one service you are interested in.");
      return;
    }

    if (!message.trim()) {
      setError("Please tell us a little about your project goals or requirements.");
      return;
    }

    if (!consent) {
      setError("Please accept the privacy policy to continue.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    const fullPhoneNumber = `${countryCode} ${cleanPhone}`;
    if (!submissionId.current) submissionId.current = crypto.randomUUID();

    try {
      // Backend persistence integration
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submissionId.current,
          fullName: fullName.trim(),
          businessName: businessName.trim() || undefined,
          email: email.trim(),
          phone: fullPhoneNumber,
          country,
          budget: budget || undefined,
          services: selectedServices,
          message: message.trim(),
          consent: true,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.inquiry?.reference || !result.inquiry?.createdAt) throw new Error(result.error || "Unable to save inquiry.");
      const inquiry = result.inquiry;
      const savedServices = Array.isArray(inquiry.services) ? inquiry.services.join(", ") : selectedServices.join(", ");
      setSavedInquiry({
        reference: inquiry.reference,
        name: inquiry.name,
        company: inquiry.businessName,
        email: inquiry.email,
        service: savedServices,
        requirements: inquiry.message || message.trim(),
        createdAt: inquiry.createdAt,
      });
      submissionId.current = crypto.randomUUID();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save inquiry.");
      submittingRef.current = false;
      setLoading(false);
      return;
    }

    submittingRef.current = false;
    setLoading(false);
  };

  const successMessage = savedInquiry ? buildConsultationWhatsAppMessage({
    name: savedInquiry.name,
    company: savedInquiry.company,
    email: savedInquiry.email,
    service: savedInquiry.service,
    reference: savedInquiry.reference,
    submittedAt: formatSubmissionTimeIST(savedInquiry.createdAt),
    requirements: savedInquiry.requirements,
  }) : "";
  const whatsappUrl = savedInquiry ? buildWhatsAppUrl(successMessage, whatsappNumber) : undefined;

  return (
    <>
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 md:p-9 shadow-sm">
      <div className="mb-6">
        <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#0B1F40] tracking-tight">
          Request a free consultation
        </h2>
        <p className="text-slate-500 text-xs sm:text-sm mt-1">
          Tell us a little about yourself and your project.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Two-Column Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Full name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Business Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Business name
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Company or brand"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Email Address */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Email address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Phone / WhatsApp with Country Code Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Phone / WhatsApp *
            </label>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Country Dial Code"
                value={countryCode}
                onChange={(e) => { setCountryCode(e.target.value); const selected = COUNTRY_CODES.find((item) => item.code === e.target.value); if (selected) setCountry(selected.label.includes("USA") ? "USA" : selected.label.match(/\(([^)]+)\)/)?.[1] || country); }}
                className="h-11 px-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 bg-slate-50 focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all shrink-0 max-w-[110px]"
              >
                {COUNTRY_CODES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all flex-1 min-w-0"
              />
            </div>
          </div>

          {/* Country */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Country *
            </label>
            <select
              required
              value={country}
              onChange={(e) => { const selected = e.target.value; setCountry(selected); const codes: Record<string, string> = { India: "+91", Singapore: "+65", Malaysia: "+60", Thailand: "+66", "Sri Lanka": "+94", USA: "+1", Canada: "+1", UAE: "+971", Kuwait: "+965", Qatar: "+974", Australia: "+61", "United Kingdom": "+44" }; if (codes[selected]) setCountryCode(codes[selected]); }}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all cursor-pointer"
            >
              <option value="" disabled>
                Select country
              </option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Budget Range */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Budget range
            </label>
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all cursor-pointer"
            >
              <option value="">Select budget</option>
              {BUDGET_RANGES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Service Selection Cards */}
        <div className="space-y-2 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-800">
              What can we help you with? *
            </label>
            <p className="text-[11px] text-slate-500">
              Select one or more services.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SERVICES_LIST.map((srv) => {
              const isSelected = selectedServices.includes(srv);
              return (
                <label
                  key={srv}
                  className={`service-select-card ${
                    isSelected ? "service-select-card--selected" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleService(srv)}
                    className="cx-checkbox"
                  />
                  <span className="flex-1">{srv}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Message Field */}
        <div className="space-y-1.5 pt-1">
          <label className="block text-xs font-semibold text-slate-700">
            Tell us about your project *
          </label>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Your goals, requirements and preferred timeline..."
            className="w-full min-h-[120px] p-3.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all resize-y"
          />
        </div>

        {/* Consent Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="cx-checkbox mt-0.5"
            />
            <span className="text-xs text-slate-600 leading-relaxed">
              I agree to be contacted about my inquiry and accept the{" "}
              <Link
                href="/privacy"
                target="_blank"
                className="text-[#124BFF] hover:underline font-medium"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#124BFF] hover:bg-[#073fd4] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Preparing WhatsApp Inquiry...</span>
              </>
            ) : (
              <>
                <span>Submit Consultation Request</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
    <SubmissionSuccessDialog open={Boolean(savedInquiry)} title="You're one step closer! 🚀" description="Your consultation request has been saved. Our team can now review your requirements and get back to you." reference={savedInquiry?.reference || ""} detail={savedInquiry?.service} whatsappUrl={whatsappUrl} onClose={() => setSavedInquiry(null)} />
    </>
  );
}
