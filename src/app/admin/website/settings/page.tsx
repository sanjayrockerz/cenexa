"use client";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { WebsitePublicSettingsEntity } from "@/types/admin";
import {
  getWebsitePublicSettings,
  updateWebsitePublicSettings,
} from "@/lib/data/website-content";
import {
  MessageCircle,
  Mail,
  Phone,
  Share2,
  FileText,
  Sliders,
  CheckCircle2,
  ExternalLink,
  Info,
  Save,
} from "lucide-react";

export default function WebsiteSettingsPage() {
  const [settings, setSettings] = useState<WebsitePublicSettingsEntity | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Form State
  const [whatsappNumber, setWhatsappNumber] = useState("9994981576");
  const [whatsappCountryCode, setWhatsappCountryCode] = useState("+91");
  const [officialEmail, setOfficialEmail] = useState("contact@cenexasystems.com");
  const [officialPhone, setOfficialPhone] = useState("+91 9994981576");
  const [bookingUrl, setBookingUrl] = useState("/contact");
  const [jobFormUrl, setJobFormUrl] = useState("");
  const [internshipFormUrl, setInternshipFormUrl] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [youtube, setYoutube] = useState("");
  const [reviewsVisible, setReviewsVisible] = useState(true);
  const [testimonialsVisible, setTestimonialsVisible] = useState(true);
  const [instagramVisible, setInstagramVisible] = useState(true);
  const [companyDescription, setCompanyDescription] = useState("Cenexa Systems. Websites, software, AI and digital marketing for growing businesses worldwide.");
  const [mainOfficeAddress, setMainOfficeAddress] = useState("No. 24/25, Anna Street, Madhavaram, Chennai - 600060, Tamil Nadu");
  const [secondaryOfficeAddress, setSecondaryOfficeAddress] = useState("Mahalakshmi Nagar, GNT Road, Red Hills, Naravarikuppam, Tamil Nadu - 600052");
  const [establishedYear, setEstablishedYear] = useState("2019");

  useEffect(() => {
    async function load() {
      const data = await getWebsitePublicSettings();
      setSettings(data);
      setWhatsappNumber(data.whatsappNumber || "9994981576");
      setWhatsappCountryCode(data.whatsappCountryCode || "+91");
      setOfficialEmail(data.officialContactEmail || "contact@cenexasystems.com");
      setOfficialPhone(data.officialPhone || "+91 9994981576");
      setBookingUrl(data.consultationBookingUrl || "/contact");
      setJobFormUrl(data.careersJobFormUrl || "");
      setInternshipFormUrl(data.careersInternshipFormUrl || "");
      setLinkedin(data.socialLinks?.linkedin || "");
      setInstagram(data.socialLinks?.instagram || "https://www.instagram.com/cenexasystems");
      setFacebook(data.socialLinks?.facebook || "");
      setYoutube(data.socialLinks?.youtube || "");
      setReviewsVisible(data.reviewsSectionVisible !== false);
      setTestimonialsVisible(data.testimonialsSectionVisible !== false);
      setInstagramVisible(data.instagramVisible !== false);
      if (data.companyDescription) setCompanyDescription(data.companyDescription);
      if (data.mainOfficeAddress) setMainOfficeAddress(data.mainOfficeAddress);
      if (data.secondaryOfficeAddress) setSecondaryOfficeAddress(data.secondaryOfficeAddress);
      if (data.establishedYear) setEstablishedYear(data.establishedYear);
      setLoading(false);
    }
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await updateWebsitePublicSettings({
      whatsappNumber: whatsappNumber.trim(),
      whatsappCountryCode: whatsappCountryCode.trim(),
      officialContactEmail: officialEmail.trim(),
      officialPhone: officialPhone.trim(),
      consultationBookingUrl: bookingUrl.trim(),
      careersJobFormUrl: jobFormUrl.trim(),
      careersInternshipFormUrl: internshipFormUrl.trim(),
      socialLinks: {
        linkedin: linkedin.trim(),
        instagram: instagram.trim(),
        facebook: facebook.trim(),
        youtube: youtube.trim(),
      },
      reviewsSectionVisible: reviewsVisible,
      testimonialsSectionVisible: testimonialsVisible,
      instagramVisible,
      companyDescription: companyDescription.trim(),
      mainOfficeAddress: mainOfficeAddress.trim(),
      secondaryOfficeAddress: secondaryOfficeAddress.trim(),
      establishedYear: establishedYear.trim(),
    });
    setSettings(updated);
    setSavedNotice("Website public settings, office addresses, and toggles updated successfully.");
  };

  const cc = whatsappCountryCode.replace(/\D/g, "") || "91";
  const num = whatsappNumber.replace(/\D/g, "") || "9994981576";
  const previewWhatsAppLink = `https://wa.me/${cc}${num}?text=${encodeURIComponent(
    "Hello Cenexa Systems! I am reaching out from your website."
  )}`;

  if (loading) {
    return (
      <AdminModulePage
        title="Website settings"
        description="Public endpoint configuration and communication channels."
        badge="WEBSITE / SETTINGS"
      >
        <div className="p-8 text-center text-slate-500 text-xs">Loading configuration...</div>
      </AdminModulePage>
    );
  }

  return (
    <AdminModulePage
      title="Public Website settings & endpoints"
      description="Configure public-facing communication channels: WhatsApp destination, contact details, Google Form careers links, and section visibility."
      badge="WEBSITE / SETTINGS"
      stats={[
        { label: "WhatsApp Endpoint", value: `${whatsappCountryCode} ${whatsappNumber}` },
        { label: "Careers Job Form", value: jobFormUrl ? "Connected" : "Pending" },
        { label: "Internship Form", value: internshipFormUrl ? "Connected" : "Pending" },
        { label: "Section Status", value: reviewsVisible && testimonialsVisible ? "All Active" : "Custom" },
      ]}
    >
      <form onSubmit={handleSave} className="space-y-6">
        {/* Saved Notice */}
        {savedNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>{savedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* 1. WhatsApp Configuration Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageCircle size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">WhatsApp Inquiry Destination</h3>
              <p className="text-xs text-slate-500">
                Direct inquiry destination requested by client (number: 9994981576 with country code).
              </p>
            </div>
          </div>

          <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-2 text-sky-900 text-xs">
            <Info size={16} className="text-sky-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Safe International Routing:</strong> Public buttons (floating WhatsApp widget, navigation header,
              and consultation CTAs) generate click-to-chat links using this exact country code and number.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Country Dialing Code *</label>
              <input
                type="text"
                required
                value={whatsappCountryCode}
                onChange={(e) => setWhatsappCountryCode(e.target.value)}
                placeholder="+91"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">e.g. +91 (India), +65 (Singapore), +971 (UAE)</span>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">WhatsApp Phone Number *</label>
              <input
                type="text"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="9994981576"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Client mobile number without leading zero</span>
            </div>
          </div>

          {/* Generated URL Preview */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Generated Public WhatsApp Link
              </span>
              <p className="font-mono text-emerald-700 break-all text-[11px]">{previewWhatsAppLink}</p>
            </div>
            <a
              href={previewWhatsAppLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shrink-0 shadow-sm transition-colors"
            >
              <ExternalLink size={12} />
              <span>Test Chat Link</span>
            </a>
          </div>
        </div>

        {/* 2. Official Contact Information */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Phone size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Official Contact & Consultation Details</h3>
              <p className="text-xs text-slate-500">
                Official contact email, calling number, and consultation booking destination.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Email Address *</label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="email"
                  required
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Voice Phone *</label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  value={officialPhone}
                  onChange={(e) => setOfficialPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Consultation Booking URL *</label>
              <input
                type="text"
                required
                value={bookingUrl}
                onChange={(e) => setBookingUrl(e.target.value)}
                placeholder="/contact or https://calendly.com/..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* 3. Careers & Google Form Application Workflows */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Careers & Google Form Applications</h3>
              <p className="text-xs text-slate-500">
                Connect external Google Forms for Job & Internship applicants on the /careers page.
              </p>
            </div>
          </div>

          <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-purple-900 text-xs leading-relaxed">
            <strong>Client Requirement (DOCX line 795):</strong> &ldquo;Internship or job application page must be separate
            - that must be a Google Form they must fill that it should come in the mail they should fill their details and
            attach their resume.&rdquo;
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Full-Time Job Application Google Form URL
              </label>
              <input
                type="url"
                value={jobFormUrl}
                onChange={(e) => setJobFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Leave empty if form is pending from client; public careers page will show honest pending status.
              </span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Internship Application Google Form URL
              </label>
              <input
                type="url"
                value={internshipFormUrl}
                onChange={(e) => setInternshipFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Dedicated Google Form for student interns to submit resume and area of interest.
              </span>
            </div>
          </div>
        </div>

        {/* 4. Social Media Channels */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Share2 size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Official Social Media Profiles</h3>
              <p className="text-xs text-slate-500">
                Connected company channels rendered in the corporate footer.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">LinkedIn Profile</label>
              <input
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/company/cenexasystems"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Instagram Profile</label>
              <input
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/cenexasystems"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Facebook Page</label>
              <input
                type="url"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="https://facebook.com/cenexasystems"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">YouTube Channel</label>
              <input
                type="url"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder="https://youtube.com/@cenexasystems"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* 5. Section Visibility Toggles */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <Sliders size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Public Section Visibility</h3>
              <p className="text-xs text-slate-500">
                Control visibility of dynamic social proof sections on the public homepage.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/60 transition-colors">
              <input
                type="checkbox"
                checked={reviewsVisible}
                onChange={(e) => setReviewsVisible(e.target.checked)}
                className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="font-semibold text-slate-900">Show Google Reviews Section</p>
                <p className="text-slate-500 text-[11px]">Display verified reviews strip on the homepage.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/60 transition-colors">
              <input
                type="checkbox"
                checked={testimonialsVisible}
                onChange={(e) => setTestimonialsVisible(e.target.checked)}
                className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="font-semibold text-slate-900">Show Video Testimonials Section</p>
                <p className="text-slate-500 text-[11px]">Display video case studies strip on the homepage.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100/60 transition-colors">
              <input
                type="checkbox"
                checked={instagramVisible}
                onChange={(e) => setInstagramVisible(e.target.checked)}
                className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="font-semibold text-slate-900">Show Instagram Channel</p>
                <p className="text-slate-500 text-[11px]">Display official Instagram links on footer and website.</p>
              </div>
            </label>
          </div>
        </div>

        {/* 6. Company Description & Registered Presence */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Company Description &amp; Registered Addresses</h3>
              <p className="text-xs text-slate-500">
                Official descriptions and headquarters rendered in About, Contact, and Footer.
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company Description *</label>
              <textarea
                rows={2}
                value={companyDescription}
                onChange={(e) => setCompanyDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Established Year *</label>
                <input
                  type="text"
                  value={establishedYear}
                  onChange={(e) => setEstablishedYear(e.target.value)}
                  placeholder="2019"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">1st / Main Office Address (Headquarters) *</label>
                <input
                  type="text"
                  value={mainOfficeAddress}
                  onChange={(e) => setMainOfficeAddress(e.target.value)}
                  placeholder="No. 24/25, Anna Street, Madhavaram, Chennai - 600060, Tamil Nadu"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Secondary Office Address *</label>
              <input
                type="text"
                value={secondaryOfficeAddress}
                onChange={(e) => setSecondaryOfficeAddress(e.target.value)}
                placeholder="Mahalakshmi Nagar, GNT Road, Red Hills, Naravarikuppam, Tamil Nadu - 600052"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-4">
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md transition-all hover:shadow-lg active:scale-95"
          >
            <Save size={15} />
            <span>Save Settings & Apply to Website</span>
          </button>
        </div>
      </form>
    </AdminModulePage>
  );
}
