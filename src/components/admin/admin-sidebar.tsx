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
  FileSignature,
  CreditCard,
  Clock,
  PiggyBank,
  RotateCcw,
  Receipt,
  BarChart3,
  UserCheck,
  Megaphone,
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
      { label: "Overview", href: "/admin", icon: LayoutDashboard },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Services & Rates", href: "/admin/services", icon: Layers },
      { label: "Projects", href: "/admin/projects", icon: FolderGit2 },
      { label: "Agreements", href: "/admin/commercial/agreements", icon: FileSignature },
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
      { label: "Client Ad Spend", href: "/admin/management/client-spend", icon: Megaphone },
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
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white border-r border-slate-200 transition-all duration-200 ease-in-out ${
          collapsed ? "w-20" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 flex-shrink-0">
          <Link href="/admin" className="flex items-center gap-3 overflow-hidden">
            {/* Cenexa Logo Icon */}
            <div className="w-9 h-9 rounded-xl bg-[#124BFF] flex items-center justify-center text-white font-bold text-lg shadow-sm flex-shrink-0">
              C
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-[#0B1F40] tracking-tight text-sm leading-tight">
                  CENEXA
                </span>
                <span className="text-[10px] font-semibold text-slate-400 tracking-wider">
                  ADMIN WORKSPACE
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Scrollable Navigation Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-200">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-1">
              {!collapsed && (
                <p className="px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-2">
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
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all group ${
                      isActive
                        ? "bg-[#EAF2FF] text-[#124BFF] font-semibold shadow-xs"
                        : "text-slate-600 hover:bg-slate-50 hover:text-[#0B1F40]"
                    } ${collapsed ? "justify-center" : ""}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon
                      size={17}
                      className={isActive ? "text-[#124BFF]" : "text-slate-400 group-hover:text-slate-600"}
                    />
                    {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!collapsed && item.badge && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          isActive
                            ? "bg-[#124BFF] text-white"
                            : "bg-slate-100 text-slate-600"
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

        {/* User Footer / Log out */}
        <div className="p-3 border-t border-slate-100 flex-shrink-0">
          <Link
            href="/admin/login"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50/60 transition-colors ${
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
