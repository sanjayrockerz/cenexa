"use client";

import { useState, useEffect, useRef } from "react";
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
  AlertTriangle,
  Info,
  Clock,
  X,
} from "lucide-react";
import { getSystemAlerts, SystemAlert, NotificationPrefs } from "@/lib/data/alerts";

interface TopbarProps {
  onOpenMobile: () => void;
}

export function AdminTopbar({ onOpenMobile }: TopbarProps) {
  const pathname = usePathname();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [dismissedPopups, setDismissedPopups] = useState<Set<string>>(new Set());
  const [alertError, setAlertError] = useState<string | null>(null);
  const chimePlayedRef = useRef<string>("");

  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Browser autoplay restriction fallback: visual popup remains visible
    }
  };

  const fetchAlerts = async () => {
    try {
      setAlertError(null);
      const res = await getSystemAlerts();
      setAlerts(res.alerts);
      setActiveCount(res.totalActiveCount);
      setPrefs(res.notificationPrefs);
      const urgent = res.alerts.filter((a) => a.stateTag === "OVERDUE" || a.stateTag === "DUE_TODAY");
      const batchKey = urgent.map((u) => u.id).join(",");
      if (res.notificationPrefs.soundAlarmEnabled && urgent.length > 0 && batchKey !== chimePlayedRef.current) {
        chimePlayedRef.current = batchKey;
        playChime();
      }
    } catch (e) {
      setAlertError(e instanceof Error ? e.message : "Failed to load alerts.");
    }
  };

  useEffect(() => {
    fetchAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchAlerts();
    } finally {
      setIsRefreshing(false);
    }
  };

  const popupAlert =
    prefs?.popupAlarmEnabled !== false
      ? alerts.find((a) => (a.stateTag === "OVERDUE" || a.stateTag === "DUE_TODAY") && !dismissedPopups.has(a.id))
      : undefined;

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
            {activeCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                {activeCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowNotifications(false)}
              />
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-100 p-3 z-50 text-xs space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-[#0B1F40]">Notifications ({activeCount})</span>
                  <Link
                    href="/admin/system/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="text-[10px] text-[#124BFF] hover:underline"
                  >
                    Manage
                  </Link>
                </div>
                <div className="space-y-2 pt-1 max-h-72 overflow-y-auto">
                  {alerts.length === 0 ? (
                    <div className="py-4 text-center text-slate-400 text-xs">
                      No active payment alarms.
                    </div>
                  ) : (
                    alerts.slice(0, 4).map((alt) => (
                      <Link
                        key={alt.id}
                        href={alt.link}
                        onClick={() => setShowNotifications(false)}
                        className={`p-2 rounded-lg border block hover:opacity-90 transition-opacity ${
                          alt.type === "OVERDUE"
                            ? "bg-red-50/70 border-red-100 text-red-900"
                            : alt.type === "UPCOMING_DUE"
                            ? "bg-amber-50/70 border-amber-100 text-amber-900"
                            : "bg-blue-50/70 border-blue-100 text-blue-900"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {alt.type === "OVERDUE" ? (
                            <AlertTriangle size={14} className="text-red-600 mt-0.5 flex-shrink-0" />
                          ) : alt.type === "UPCOMING_DUE" ? (
                            <Clock size={14} className="text-amber-600 mt-0.5 flex-shrink-0" />
                          ) : (
                            <Info size={14} className="text-[#124BFF] mt-0.5 flex-shrink-0" />
                          )}
                          <div>
                            <p className="font-semibold text-[11px]">{alt.title}</p>
                            <p className="text-[10px] opacity-80 line-clamp-2 mt-0.5">{alt.subtitle}</p>
                          </div>
                        </div>
                      </Link>
                    ))
                  )}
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

      {alertError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs shadow-lg">
          {alertError}
        </div>
      )}

      {popupAlert && (
        <div className="fixed bottom-4 right-4 z-50 w-80 bg-white border border-rose-200 rounded-2xl shadow-xl p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${popupAlert.stateTag === "OVERDUE" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>
              {popupAlert.stateTag === "OVERDUE" ? "OVERDUE ALARM" : "DUE TODAY"}
            </span>
            <button
              type="button"
              onClick={() => setDismissedPopups((prev) => new Set(prev).add(popupAlert.id))}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close popup"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-xs font-bold text-[#0B1F40]">{popupAlert.title}</p>
          <p className="text-[11px] text-slate-500">{popupAlert.subtitle}</p>
          <div className="flex items-center justify-between pt-1">
            <Link
              href={popupAlert.href}
              onClick={() => setDismissedPopups((prev) => new Set(prev).add(popupAlert.id))}
              className="text-[11px] font-bold text-[#124BFF] hover:underline"
            >
              Open Obligation →
            </Link>
            <Link href="/admin/system/notifications" className="text-[11px] text-slate-500 hover:text-slate-800">
              Follow-ups
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
