"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, Check, Settings2, Shield, X } from "lucide-react";
import { useWhatsAppNumber } from "./use-whatsapp-number";
import { buildWhatsAppUrl, GENERAL_PUBLIC_WHATSAPP_MESSAGE } from "@/lib/whatsapp";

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
  const whatsappNumber = useWhatsAppNumber();
  const [showBackTop, setShowBackTop] = useState(false);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>(DEFAULT_PREFERENCES);

  // WhatsApp redirection link with client's exact prefilled message
  const whatsappUrl = buildWhatsAppUrl(GENERAL_PUBLIC_WHATSAPP_MESSAGE, whatsappNumber);

  // 1. Scroll listener for Back to Top (appear only after scrolling > 300px)
  useEffect(() => {
    const handleScroll = () => {
      setShowBackTop(window.scrollY > 300);
    };
    handleScroll();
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

    const handleOpenPref = () => {
      setPreferencesModalOpen(true);
    };
    window.addEventListener("open-cookie-preferences", handleOpenPref);
    return () => window.removeEventListener("open-cookie-preferences", handleOpenPref);
  }, []);

  const saveConsent = (updated: CookiePreferences) => {
    try {
      localStorage.setItem("cenexa_cookie_consent", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("cenexa-cookie-consent-updated"));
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

  return (
    <>
      {/* 
        Single shared fixed-position wrapper for Back to Top and WhatsApp buttons.
        - Back to Top above WhatsApp.
        - Both buttons have identical 52px x 52px outer dimensions.
        - Both share exactly the same horizontal centre (aligned on vertical axis).
        - Maintain exact 12px vertical gap.
        - Adjusted cleanly above cookie consent banner when visible.
      */}
      <aside
        className="floating-actions"
        style={{
          bottom: cookieBannerOpen
            ? "calc(160px + env(safe-area-inset-bottom, 0px))"
            : "calc(24px + env(safe-area-inset-bottom, 0px))",
        }}
        aria-label="Quick actions"
      >
        {/* Back to Top button: appears only when scrolled */}
        {showBackTop && (
          <button
            type="button"
            onClick={scrollToTop}
            className="floating-btn-backtop"
            aria-label="Back to top"
            title="Back to top"
          >
            <ArrowUp size={22} strokeWidth={2.5} />
          </button>
        )}

        {/* WhatsApp button: remains anchored at bottom of wrapper */}
        <a
          id="floating-whatsapp-btn"
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="floating-btn-whatsapp"
          aria-label="Chat with Cenexa Systems on WhatsApp"
          title="Chat with Cenexa Systems (+91 99949 81576)"
        >
          <svg
            className="w-7 h-7 fill-current"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M17.472 14.382c-.301-.15-1.78-.879-2.056-.98-.276-.101-.477-.15-.678.15s-.779.98-.955 1.181c-.176.201-.351.226-.653.075s-1.272-.469-2.423-1.496c-.896-.799-1.501-1.786-1.677-2.087-.176-.301-.019-.464.132-.614.136-.135.301-.351.452-.527.15-.176.201-.301.301-.502.101-.201.05-.377-.025-.527s-.678-1.633-.93-2.235c-.244-.587-.494-.508-.678-.517-.176-.009-.377-.009-.578-.009s-.527.075-.804.377c-.276.301-1.055 1.03-1.055 2.512s1.08 2.914 1.231 3.115c.15.201 2.125 3.245 5.148 4.552.719.311 1.28.497 1.718.636.722.23 1.379.197 1.899.12.579-.087 1.78-.728 2.031-1.431.251-.703.251-1.306.176-1.431-.076-.126-.276-.201-.577-.352z" />
            <path d="M12 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.438 5.178L2 22l4.981-1.307A9.957 9.957 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18.2c-1.628 0-3.14-.543-4.364-1.458l-.313-.233-2.957.776.789-2.883-.255-.327A8.156 8.156 0 013.8 12c0-4.521 3.679-8.2 8.2-8.2 4.521 0 8.2 3.679 8.2 8.2 0 4.521-3.679 8.2-8.2 8.2z" />
          </svg>
        </a>
      </aside>

      {/* Responsive Cookie Consent Banner */}
      {cookieBannerOpen && (
        <aside
          id="cookie-consent-banner"
          className="fixed left-4 right-4 md:left-6 md:right-auto md:max-w-2xl bottom-4 z-50 p-3 sm:p-5 md:p-6 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-2xl transition-all"
          aria-label="Cookie consent banner"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4">
            <div className="space-y-1 sm:space-y-1.5 flex-1 pr-0 sm:pr-2">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-[#175cff]" />
                <strong className="text-[13px] sm:text-sm font-bold text-[#0d2240]">
                  Cookie choices
                </strong>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 leading-snug sm:leading-relaxed">
                We use necessary cookies and optional analytics and marketing cookies. Read our{" "}
                <Link href="/cookies" className="text-[#175cff] font-semibold hover:underline">
                  Cookie Notice
                </Link>{" "}
                to learn more.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setPreferencesModalOpen(true)}
                className="min-h-11 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Manage
              </button>
              <button
                type="button"
                onClick={handleRejectAll}
                className="min-h-11 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-bold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="min-h-11 px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-bold text-white bg-[#175cff] hover:bg-[#073fd4] rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                Accept all
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Management Modal */}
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
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Close preferences dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 py-4 text-xs text-slate-600">
              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <h4 className="font-bold text-slate-800 text-xs mb-1">
                    Strictly Necessary Cookies
                  </h4>
                  <p className="text-[11px] leading-relaxed">
                    Essential for website core functions, navigation, and security. Cannot be disabled.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#175cff] bg-blue-50 px-2 py-0.5 rounded-md shrink-0">
                  Always Active
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <h4 className="font-bold text-slate-800 text-xs mb-1">
                    Performance &amp; Analytics
                  </h4>
                  <p className="text-[11px] leading-relaxed">
                    Helps us understand how visitors interact with Cenexa Systems to enhance experience.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.analytics}
                  onChange={(e) =>
                    setPreferences((prev) => ({ ...prev, analytics: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-[#175cff] accent-[#175cff] cursor-pointer mt-1"
                />
              </div>

              <div className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <h4 className="font-bold text-slate-800 text-xs mb-1">
                    Personalization &amp; Marketing
                  </h4>
                  <p className="text-[11px] leading-relaxed">
                    Used to remember your preferences and deliver tailored communication.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.marketing}
                  onChange={(e) =>
                    setPreferences((prev) => ({ ...prev, marketing: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-[#175cff] accent-[#175cff] cursor-pointer mt-1"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreferencesModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveConsent(preferences)}
                className="px-5 py-2 text-xs font-bold text-white bg-[#175cff] hover:bg-[#073fd4] rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
