import type { ReactNode } from "react";

export function statusTone(status: string) {
  const value = status.toUpperCase().replace(/[\s_-]/g, "");
  if (["ACTIVE", "PAID", "COMPLETED", "PROCESSED", "SELECTED", "APPROVED"].includes(value)) return "positive";
  if (["INPROGRESS", "PUBLISHED", "ISSUED"].includes(value)) return "info";
  if (["PENDING", "PARTPAID", "PARTIALLYPAID", "ONHOLD", "INACTIVE"].includes(value)) return "warning";
  if (["OVERDUE", "CANCELLED", "CANCELED", "REJECTED", "FAILED"].includes(value)) return "negative";
  if (value === "DIGITALMARKETING") return "purple";
  return "neutral";
}

export function AdminStatusBadge({ status, children }: { status: string; children: ReactNode }) {
  return <span className="admin-status-badge" data-tone={statusTone(status)}>{children}</span>;
}
