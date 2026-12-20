"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "./admin-sidebar";
import { AdminTopbar } from "./admin-topbar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const openMobileNav = () => setMobileOpen(true);
    window.addEventListener("cenexa:open-admin-mobile-nav", openMobileNav);
    return () => window.removeEventListener("cenexa:open-admin-mobile-nav", openMobileNav);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // If on login page, render clean standalone view without sidebar or topbar
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <div className="admin-root min-h-screen bg-[#F8FAFF] flex flex-col text-slate-800 font-sans antialiased">
      {/* Sidebar Navigation */}
      <AdminSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Layout Area */}
      <div
        className={`min-w-0 flex-1 flex flex-col transition-all duration-200 ease-in-out ${
          collapsed ? "lg:pl-20" : "lg:pl-[220px]"
        }`}
      >
        {/* The dashboard owns its reference-matched header; other modules keep the shared topbar. */}
        {pathname !== "/admin" && <AdminTopbar onOpenMobile={() => setMobileOpen(true)} />}

        {/* Content Canvas */}
        <main className={`admin-canvas flex-1 ${pathname === "/admin" ? "" : "admin-canvas--module"}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
