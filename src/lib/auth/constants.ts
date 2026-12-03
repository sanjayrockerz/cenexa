export const ALLOWED_ADMIN_EMAIL = "cenexasystems@gmail.com";

export function isAllowedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ALLOWED_ADMIN_EMAIL);
}

export function sanitizeAdminRedirect(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "/admin";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/admin/login") ||
    trimmed.includes("\\")
  ) {
    return "/admin";
  }
  return trimmed;
}
