"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, ChevronDown, MessageCircle } from "lucide-react";
import { buildProjectEnquiryWhatsAppMessage, createWhatsAppUrl, DEFAULT_WHATSAPP_NUMBER } from "@/lib/whatsapp";

const SERVICES_LIST = [
  "Website Development",
  "Custom & Billing Software",
  "AI Automation & WhatsApp Chatbots",
  "Digital Marketing",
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
  "South Africa",
  "UAE",
  "Kuwait",
  "Qatar",
  "Australia",
  "United Kingdom",
  "Other",
];

export function ConsultationForm() {
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("India");
  const [selectedServices, setSelectedServices] = useState<string[]>(["Website Development"]);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const [whatsAppNotice, setWhatsAppNotice] = useState("");

  const toggleService = (srv: string) => {
    setSelectedServices((prev) => prev.includes(srv) ? prev.filter((s) => s !== srv) : [...prev, srv]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setWhatsAppNotice("");
    setWhatsAppUrl("");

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

    const whatsappMessage = buildProjectEnquiryWhatsAppMessage({
      name: fullName,
      company: businessName,
      phone: `${countryCode} ${cleanPhone}`,
      email,
      service: selectedServices.join(", "),
      location: country,
      requirements: message,
    });
    const link = createWhatsAppUrl(DEFAULT_WHATSAPP_NUMBER, whatsappMessage);
    if (!link) {
      setError("WhatsApp could not be opened with these details. Please check the form and try again.");
      return;
    }
    setWhatsAppUrl(link);
    window.open(link, "_blank", "noopener,noreferrer");
    setWhatsAppNotice("Your WhatsApp message is ready. Review it and choose Send there. Your details were not saved as an inquiry.");
  };

  return (
    <>
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7 shadow-sm">
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1F40] tracking-tight">
          Request a free consultation
        </h2>
        <p className="text-slate-500 text-xs sm:text-sm mt-1">
          Tell us a little about yourself and your project.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="public-form space-y-4" noValidate>
        {/* Two-Column Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-slate-700">
              Full name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="w-full h-11 px-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Business Name */}
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-slate-700">
              Business name
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Company or brand"
              className="w-full h-11 px-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Email Address */}
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-slate-700">
              Email address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full h-11 px-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all"
            />
          </div>

          {/* Country */}
          <div className="space-y-1.5">
            <label className="block text-[13px] font-semibold text-slate-700">
              Country *
            </label>
            <select
              required
              value={country}
              onChange={(e) => { const selected = e.target.value; setCountry(selected); const codes: Record<string, string> = { India: "+91", Singapore: "+65", Malaysia: "+60", Thailand: "+66", "Sri Lanka": "+94", USA: "+1", Canada: "+1", UAE: "+971", Kuwait: "+965", Qatar: "+974", Australia: "+61", "United Kingdom": "+44" }; if (codes[selected]) setCountryCode(codes[selected]); }}
              className="w-full h-11 px-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all cursor-pointer"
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

          {/* Phone / WhatsApp with Country Code Selector */}
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-[13px] font-semibold text-slate-700">
              Phone / WhatsApp *
            </label>
            <div className="flex items-center gap-2">
              <div className="relative shrink-0 w-[86px] h-11">
                <div
                  aria-hidden="true"
                  className="w-full h-full px-2.5 rounded-[10px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 flex items-center justify-between gap-1 pointer-events-none"
                >
                  <span className="truncate">{countryCode}</span>
                  <ChevronDown size={14} className="text-slate-500 shrink-0" />
                </div>
                <select
                  aria-label="Country Dial Code"
                  value={countryCode}
                  onChange={(e) => { setCountryCode(e.target.value); const selected = COUNTRY_CODES.find((item) => item.code === e.target.value); if (selected) setCountry(selected.label.includes("USA") ? "USA" : selected.label.match(/\(([^)]+)\)/)?.[1] || country); }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  {COUNTRY_CODES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full h-11 px-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all flex-1 min-w-0"
              />
            </div>
          </div>
        </div>

        {/* Service Selection Cards */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label className="block text-[13px] font-semibold text-slate-800">
              What can we help you with? *
            </label>
            <span className="text-[11px] text-slate-500">Select one or more</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
        <div className="space-y-1.5">
          <label className="block text-[13px] font-semibold text-slate-700">
            Tell us about your project *
          </label>
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Your goals, requirements and preferred timeline..."
            className="w-full min-h-[96px] p-3 rounded-[10px] border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 bg-white focus:outline-none focus:border-[#124BFF] focus:ring-2 focus:ring-[#124BFF]/20 transition-all resize-y"
          />
        </div>

        {/* Consent Checkbox */}
        <div>
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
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

        {whatsAppNotice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">{whatsAppNotice} {whatsAppUrl && <a className="ml-1 font-bold underline" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>}</p>}
        <p className="text-[11px] text-slate-500">Your project details will be shared with Cenexa through WhatsApp after you review and send the message.</p>
        {/* Submit Button */}
        <div>
          <button type="submit" className="w-full sm:w-auto h-11 px-6 rounded-[10px] bg-[#124BFF] hover:bg-[#073fd4] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#124BFF]">
            <MessageCircle size={16} /> Continue on WhatsApp <ArrowRight size={15} />
          </button>
        </div>
      </form>
    </div>
    </>
  );
}
