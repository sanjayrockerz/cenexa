import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

function signingSecret() {
  const secret = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Invoice sharing is not configured on this server.");
  return secret;
}

export function createInvoiceShareToken(invoiceNumber: string) {
  return createHmac("sha256", signingSecret())
    .update(`cenexa-public-invoice:v1:${invoiceNumber}`)
    .digest("base64url");
}

export function verifyInvoiceShareToken(invoiceNumber: string, token: string | null | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const expected = Buffer.from(createInvoiceShareToken(invoiceNumber));
  const supplied = Buffer.from(token);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function createInvoiceShareUrl(invoiceNumber: string) {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || "cenexa-digital-studio.vercel.app";
  const baseUrl = process.env.NODE_ENV === "production"
    ? `https://${productionHost}`
    : process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  const url = new URL(`/invoice/${encodeURIComponent(invoiceNumber)}`, baseUrl);
  url.searchParams.set("token", createInvoiceShareToken(invoiceNumber));
  return url.toString();
}
