"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FolderGit2,
  Layers,
  GitPullRequest,
  Calendar,
  MessageSquare,
  ReceiptText,
  CreditCard,
  Clock,
  PiggyBank,
  RotateCcw,
  Receipt,
  BarChart3,
  UserCheck,
  Share2,
  GraduationCap,
  Bell,
  Settings,
  History,
  ShieldAlert,
  Star,
  Video,
  Film,
  Globe,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from "lucide-react";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Services & Rates", href: "/admin/services", icon: Layers },
      { label: "Projects", href: "/admin/projects", icon: FolderGit2 },
      { label: "Leads & CRM", href: "/admin/leads", icon: GitPullRequest, badge: "4" },
      { label: "Calendar", href: "/admin/calendar", icon: Calendar },
      { label: "Inquiries", href: "/admin/inquiries", icon: MessageSquare, badge: "3" },
    ],
  },
  {
    title: "FINANCE",
    items: [
      { label: "Billing & Invoices", href: "/admin/finance/invoices", icon: ReceiptText },
      { label: "Payments", href: "/admin/finance/payments", icon: CreditCard },
      { label: "Advances", href: "/admin/finance/advances", icon: Clock },
      { label: "Credit & EMI", href: "/admin/finance/credit-emi", icon: PiggyBank },
      { label: "Refunds", href: "/admin/finance/refunds", icon: RotateCcw },
      { label: "Expenses", href: "/admin/finance/expenses", icon: Receipt },
      { label: "Payroll Ledger", href: "/admin/finance/payroll", icon: UserCheck },
      { label: "Analytics & Reports", href: "/admin/finance/reports", icon: BarChart3 },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Workers & Payroll", href: "/admin/management/workers", icon: UserCheck },
      { label: "Ownership", href: "/admin/management/ownership", icon: UserCheck },
      { label: "Referrals", href: "/admin/management/referrals", icon: Share2 },
      { label: "Internships", href: "/admin/management/internships", icon: GraduationCap },
    ],
  },
  {
    title: "WEBSITE CONTENT",
    items: [
      { label: "Google Reviews", href: "/admin/website/reviews", icon: Star },
      { label: "Video Testimonials", href: "/admin/website/testimonials", icon: Video },
      { label: "Instagram Reels", href: "/admin/website/reels", icon: Film },
      { label: "Website Settings", href: "/admin/website/settings", icon: Globe },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { label: "Notifications", href: "/admin/system/notifications", icon: Bell },
      { label: "Settings", href: "/admin/system/settings", icon: Settings },
      { label: "Audit Logs", href: "/admin/system/audit-logs", icon: History },
      { label: "Security", href: "/admin/system/security", icon: ShieldAlert },
    ],
  },
];

export function AdminSidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  // The Dashboard reference defines the single shared administrator shell.
  // Route-specific pages must not switch the navigation into a separate theme.
  const darkWorkspace = false;

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col overflow-hidden border-r transition-all duration-200 ease-in-out ${darkWorkspace ? "border-[#1d3768] bg-[#081631]" : "border-[#e4e8f1] bg-[#fbfcff]"} ${
          collapsed ? "w-20" : "w-[220px]"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className={`h-[78px] flex items-center justify-between px-4 border-b flex-shrink-0 relative z-10 ${darkWorkspace ? "border-white/10" : "border-[#edf0f6]"}`}>
          <Link href="/admin" className="flex items-center gap-3 overflow-hidden">
            {/* Cenexa Logo Icon */}
            <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-[12px] bg-[#155DFC] text-lg font-extrabold text-white shadow-[0_6px_14px_rgba(21,93,252,.22)]">
              <span className="font-black">C</span>
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className={`font-extrabold tracking-tight text-[17px] leading-tight ${darkWorkspace ? "text-white" : "text-[#0B1F40]"}`}>
                  CENEXA
                </span>
                <span className={`text-[10px] font-semibold tracking-wider ${darkWorkspace ? "text-[#a8b7d5]" : "text-slate-400"}`}>
                  SYSTEMS
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden lg:flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${darkWorkspace ? "text-[#a8b7d5] hover:bg-white/10 hover:text-white" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"}`}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Scrollable Navigation Groups */}
        <div className="relative z-10 flex-1 overflow-y-auto px-3 py-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-200">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-1">
              {!collapsed && (
                <p className={`px-3 text-[10px] font-bold tracking-wider uppercase mb-2 ${darkWorkspace ? "text-[#91a4c9]" : "text-slate-400"}`}>
                  {section.title}
                </p>
              )}

              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMobile}
                className={`flex items-center gap-3 px-3 py-[7px] rounded-[8px] text-[11px] font-medium transition-all group ${
                      isActive
                        ? "bg-[#155DFC] text-white font-semibold shadow-[0_5px_12px_rgba(21,93,252,.2)]"
                        : darkWorkspace ? "text-[#f1f5ff] hover:bg-white/10 hover:text-white" : "text-[#344054] hover:bg-[#eef3ff] hover:text-[#155DFC]"
                    } ${collapsed ? "justify-center" : ""}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon
                      size={14}
                      className={isActive ? "text-white" : darkWorkspace ? "text-[#a8b7d5] group-hover:text-white" : "text-[#718096] group-hover:text-[#155DFC]"}
                    />
                    {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!collapsed && item.badge && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-[#edf1f8] text-[#667085]"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-7 z-0 h-24 overflow-hidden opacity-90">
          <svg viewBox="0 0 240 100" preserveAspectRatio="none" className="h-full w-full">
            <path fill="#dbe8ff" d="M0 56c38-21 69-18 104-4 42 17 72 10 136-27v75H0Z" />
            <path fill="#eef4ff" d="M0 70c42-20 75-17 112-5 45 14 79 5 128-24v59H0Z" />
          </svg>
        </div>

        {/* User Footer / Log out */}
        <div className={`p-3 border-t flex-shrink-0 relative z-10 ${darkWorkspace ? "border-white/10" : "border-[#edf0f6]"}`}>
          <Link
            href="/admin/login"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${darkWorkspace ? "text-[#a8b7d5] hover:bg-white/10 hover:text-white" : "text-slate-500 hover:text-red-600 hover:bg-red-50/60"} ${
              collapsed ? "justify-center" : ""
            }`}
            title="Log out"
          >
            <LogOut size={16} className="text-slate-400 hover:text-red-600" />
            {!collapsed && <span>Exit Portal</span>}
          </Link>
        </div>
      </aside>
    </>
  );
}
