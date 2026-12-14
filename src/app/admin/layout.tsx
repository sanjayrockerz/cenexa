import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import "./admin-workspace.css";

// Prevent private admin data from ever being statically cached or pre-rendered
export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Cenexa Admin Workspace",
  description: "Executive business and financial operations management portal.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
