"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, Check, Settings2, Shield, X } from "lucide-react";

interface CookiePreferences {
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
  decided: boolean;
}

const DEFAULT_PREFERENCES: CookiePreferences = {
  essential: true,
  analytics: false,
  marketing: false,
  decided: false,
};

export function GlobalFloatingWidgets() {
  const [showBackTop, setShowBackTop] = useState(false);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>(DEFAULT_PREFERENCES);

  // WhatsApp redirection link with client's exact prefilled message
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hi Cenexa Systems, I would like to know more about your services.");

  // 1. Scroll listener for Back to Top
  useEffect(() => {
    const handleScroll = () => {
      setShowBackTop(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // 2. Cookie Consent state check & listener
  useEffect(() => {
    try {
      const stored = localStorage.getItem("cenexa_cookie_consent");
      if (stored) {
        const parsed = JSON.parse(stored);
        setPreferences(parsed);
        setCookieBannerOpen(false);
      } else {
        setCookieBannerOpen(true);
      }
    } catch {
      setCookieBannerOpen(true);
    }

    // Custom event to reopen preferences from footer "Cookie Settings"
    const handleOpenPref = () => {
      setPreferencesModalOpen(true);
    };
    window.addEventListener("open-cookie-preferences", handleOpenPref);
    return () => window.removeEventListener("open-cookie-preferences", handleOpenPref);
  }, []);

  const saveConsent = (updated: CookiePreferences) => {
    try {
      localStorage.setItem("cenexa_cookie_consent", JSON.stringify(updated));
    } catch {}
    setPreferences(updated);
    setCookieBannerOpen(false);
    setPreferencesModalOpen(false);
  };

  const handleAcceptAll = () => {
    saveConsent({
      essential: true,
      analytics: true,
      marketing: true,
      decided: true,
    });
  };

  const handleRejectAll = () => {
    saveConsent({
      essential: true,
      analytics: false,
      marketing: false,
      decided: true,
    });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Determine bottom offset for floating action buttons:
  // When the cookie banner is visible, raise buttons above it so there's zero overlap (as shown in reference screenshot)
  const whatsappBottomClass = cookieBannerOpen
    ? "bottom-[155px]"
    : "bottom-6";
  const backTopBottomClass = cookieBannerOpen
    ? "bottom-[220px]"
    : "bottom-[84px]";

  return (
    <>
      {/* 1. Reusable Back to Top Button */}
      {showBackTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className={`fixed right-6 ${backTopBottomClass} z-40 w-11 h-11 rounded-full bg-[#175cff] text-white flex items-center justify-center shadow-lg hover:bg-[#073fd4] hover:scale-105 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#175cff] focus:ring-offset-2`}
          aria-label="Back to top"
        >
          <ArrowUp size={20} strokeWidth={2.5} />
        </button>
      )}

      {/* 2. Persistent Floating WhatsApp Button */}
      <a
        id="floating-whatsapp-btn"
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`fixed right-6 ${whatsappBottomClass} z-40 w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-xl hover:bg-[#20ba5a] hover:scale-110 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2`}
        aria-label="Chat with Cenexa Systems on WhatsApp"
        title="Chat with Cenexa Systems (+91 99949 81576)"
      >
        {/* Official WhatsApp logo SVG */}
        <svg
          className="w-7 h-7 md:w-8 md:h-8 fill-current"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M17.472 14.382c-.301-.15-1.78-.879-2.056-.98-.276-.101-.477-.15-.678.15s-.779.98-.955 1.181c-.176.201-.351.226-.653.075s-1.272-.469-2.423-1.496c-.896-.799-1.501-1.786-1.677-2.087-.176-.301-.019-.464.132-.614.136-.135.301-.351.452-.527.15-.176.201-.301.301-.502.101-.201.05-.377-.025-.527s-.678-1.633-.93-2.235c-.244-.587-.494-.508-.678-.517-.176-.009-.377-.009-.578-.009s-.527.075-.804.377c-.276.301-1.055 1.03-1.055 2.512s1.08 2.914 1.231 3.115c.15.201 2.125 3.245 5.148 4.552.719.311 1.28.497 1.718.636.722.23 1.379.197 1.899.12.579-.087 1.78-.728 2.031-1.431.251-.703.251-1.306.176-1.431-.076-.126-.276-.201-.577-.352z" />
          <path d="M12 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.438 5.178L2 22l4.981-1.307A9.957 9.957 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18.2c-1.628 0-3.14-.543-4.364-1.458l-.313-.233-2.957.776.789-2.883-.255-.327A8.156 8.156 0 013.8 12c0-4.521 3.679-8.2 8.2-8.2 4.521 0 8.2 3.679 8.2 8.2 0 4.521-3.679 8.2-8.2 8.2z" />
        </svg>
      </a>

      {/* 3. Responsive Cookie Consent Banner */}
      {cookieBannerOpen && (
        <aside
          id="cookie-consent-banner"
          className="fixed left-4 right-4 md:left-6 md:right-auto md:max-w-2xl bottom-4 z-50 p-5 md:p-6 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-2xl transition-all"
          aria-label="Cookie consent banner"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1 pr-2">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-[#175cff]" />
                <strong className="text-sm font-bold text-[#0d2240]">
                  Your Privacy &amp; Cookie Choices
                </strong>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                We use cookies to ensure site functionality, analyze performance, and personalize interactions. Read our{" "}
                <Link href="/cookies" className="text-[#175cff] font-semibold hover:underline">
                  Cookie Notice
                </Link>{" "}
                to learn more.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setPreferencesModalOpen(true)}
                className="px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Manage
              </button>
              <button
                type="button"
                onClick={handleRejectAll}
                className="px-3 py-2 text-xs font-bold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="px-4 py-2 text-xs font-bold text-white bg-[#175cff] hover:bg-[#073fd4] rounded-xl transition-colors shadow-xs"
              >
                Accept all
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* 4. Cookie Preferences Management Modal */}
      {preferencesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Settings2 size={18} className="text-[#175cff]" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  Manage Cookie Preferences
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreferencesModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              {/* Category 1: Essential */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">Essential Cookies (Always Enabled)</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700">
                    Required
                  </span>
                </div>
                <p className="text-slate-500 leading-relaxed">
                  Necessary for website security, page routing, form handling, and session authentication. These cannot be disabled.
                </p>
              </div>

              {/* Category 2: Analytics */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">Analytics &amp; Performance</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.analytics}
                      onChange={(e) =>
                        setPreferences({ ...preferences, analytics: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#175cff]"></div>
                  </label>
                </div>
                <p className="text-slate-500 leading-relaxed">
                  Helps us understand how visitors interact with our pages, popular service surfaces, and performance metrics.
                </p>
              </div>

              {/* Category 3: Marketing */}
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">Marketing &amp; Campaigns</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.marketing}
                      onChange={(e) =>
                        setPreferences({ ...preferences, marketing: e.target.checked })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#175cff]"></div>
                  </label>
                </div>
                <p className="text-slate-500 leading-relaxed">
                  Used for measuring Meta Ads conversion efficiency and localized business campaign attribution.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreferencesModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveConsent({ ...preferences, decided: true })}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#175cff] hover:bg-[#073fd4] rounded-xl shadow-xs"
              >
                <Check size={14} /> Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
