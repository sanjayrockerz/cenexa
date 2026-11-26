"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  Search,
  Bell,
  RefreshCw,
  User,
  Shield,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";

interface TopbarProps {
  onOpenMobile: () => void;
}

export function AdminTopbar({ onOpenMobile }: TopbarProps) {
  const pathname = usePathname();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Compute breadcrumbs from pathname
  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbSection =
    segments.length <= 1
      ? "Workspace"
      : segments[1] === "finance"
      ? "Finance"
      : segments[1] === "management"
      ? "Management"
      : segments[1] === "system"
      ? "System"
      : "Workspace";

  const breadcrumbPage =
    segments.length <= 1
      ? "Overview"
      : segments[segments.length - 1]
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400 font-medium">{breadcrumbSection}</span>
          <span className="text-slate-300">/</span>
          <span className="text-[#0B1F40] font-semibold">{breadcrumbPage}</span>
        </nav>
      </div>

      {/* Right: Search, Notifications, Refresh, Profile */}
      <div className="flex items-center gap-3">
        {/* Global Search Input */}
        <div className="relative hidden md:block w-64 lg:w-80">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search anything..."
            className="w-full h-9 pl-9 pr-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#124BFF] focus:border-[#124BFF] transition-all"
          />
        </div>

        {/* Sync / Refresh Button */}
        <button
          type="button"
          onClick={handleRefresh}
          className="p-2 rounded-lg text-slate-400 hover:text-[#124BFF] hover:bg-slate-50 transition-colors"
          title="Refresh dashboard data"
        >
          <RefreshCw size={17} className={isRefreshing ? "animate-spin text-[#124BFF]" : ""} />
        </button>

        {/* Notification Bell with Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 relative transition-colors"
            title="Notifications"
          >
            <Bell size={18} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#124BFF] ring-2 ring-white" />
          </button>

          {showNotifications && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowNotifications(false)}
              />
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-100 p-3 z-50 text-xs space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-[#0B1F40]">Notifications (3)</span>
                  <span className="text-[10px] text-[#124BFF] cursor-pointer hover:underline">
                    Mark all read
                  </span>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="p-2 rounded-lg bg-red-50/70 border border-red-100 flex items-start gap-2.5">
                    <AlertTriangle size={15} className="text-red-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-red-900">Overdue Payment Alert</p>
                      <p className="text-[11px] text-red-700">Metro Retail ₹45,000 is 18 days overdue.</p>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-100 flex items-start gap-2.5">
                    <Info size={15} className="text-[#124BFF] mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-blue-900">New Website Inquiry</p>
                      <p className="text-[11px] text-blue-700">Rohan Varma submitted an inquiry for Cloud Billing.</p>
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-start gap-2.5">
                    <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-emerald-900">Payment Received</p>
                      <p className="text-[11px] text-emerald-700">ABC Technologies paid ₹25,000 via UPI.</p>
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 text-center">
                  <Link
                    href="/admin/system/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="text-[11px] font-bold text-[#124BFF] hover:underline"
                  >
                    View All Notifications &amp; Alarms →
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Admin Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowProfile(!showProfile)}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-[#EAF2FF] text-[#124BFF] font-bold text-xs flex items-center justify-center ring-1 ring-[#124BFF]/20">
              A
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-[#0B1F40]">
              Admin
            </span>
          </button>

          {showProfile && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowProfile(false)}
              />
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-slate-100 p-2 z-50 text-xs">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="font-bold text-[#0B1F40]">Cenexa Executive</p>
                  <p className="text-[11px] text-slate-400">admin@cenexa.com</p>
                </div>
                <div className="py-1">
                  <Link
                    href="/admin/system/settings"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-50"
                  >
                    <User size={14} /> Profile & Settings
                  </Link>
                  <Link
                    href="/admin/system/security"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-50"
                  >
                    <Shield size={14} /> Security & OTP
                  </Link>
                </div>
                <div className="pt-1 border-t border-slate-100">
                  <Link
                    href="/admin/login"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <LogOut size={14} /> Log out
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
