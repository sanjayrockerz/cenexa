"use server";

import { createHmac, timingSafeEqual } from "crypto";

import { cookies } from "next/headers";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env, isSupabaseConfigured } from "@/lib/env";
import { getAdminSession } from "@/lib/auth/actions";

const MFA_STEP_UP_COOKIE = "cenexa_admin_mfa_step_up";
const CONFIDENTIAL_WINDOW_MS = 15 * 60 * 1000;

function signStepUpPayload(payload: string): string | null {
  const secret = env.SUPABASE_SERVICE_ROLE_KEY;
  return secret ? createHmac("sha256", secret).update(payload).digest("base64url") : null;
}

export interface MfaFactorSummary {
  id: string;
  friendlyName: string;
  status: string;
}

export interface MfaStatusSummary {
  enrolled: boolean;
  factors: MfaFactorSummary[];
  stepUpActive: boolean;
  email: string;
  role: string;
  mfaEnabledFlag: boolean;
  publicSignUpDisabled: boolean | null;
  publicSignUpStatusError?: string;
}

async function writeMfaAudit(
  actorId: string,
  actorEmail: string,
  action: string,
  metadata?: Record<string, unknown>
) {
  try {
    const adminDb = createAdminClient();
    if (!adminDb) return;
    await adminDb.from("audit_logs").insert({
      actor_id: actorId,
      actor_email: actorEmail,
      action,
      entity_type: "MFA",
      entity_id: actorId,
      metadata: metadata || {},
    } as never);
  } catch {
    // Non-blocking audit insert
  }
}

async function getPublicSignupSetting(): Promise<{ disabled: boolean | null; error?: string }> {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { disabled: null, error: "Supabase Auth is not configured." };
  }
  try {
    const response = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
      cache: "no-store",
    });
    if (!response.ok) return { disabled: null, error: `Supabase Auth settings returned ${response.status}.` };
    const settings = (await response.json()) as { disable_signup?: boolean };
    return { disabled: settings.disable_signup === true };
  } catch {
    return { disabled: null, error: "Unable to verify Supabase Auth sign-up settings." };
  }
}

/**
 * Check whether the current admin session has completed MFA step-up verification
 * within the last 15 minutes. Bound to the authenticated user ID.
 */
export async function isMfaStepUpActive(): Promise<boolean> {
  const session = await getAdminSession();
  if (!session) return false;

  const cookieStore = await cookies();
  const stepUpCookie = cookieStore.get(MFA_STEP_UP_COOKIE)?.value;
  if (!stepUpCookie) return false;

  const parts = stepUpCookie.split(":");
  if (parts.length !== 3) return false;

  const [cookieUserId, timestampStr, signature] = parts;
  if (cookieUserId !== session.user.id) return false;
  const expectedSignature = signStepUpPayload(`${cookieUserId}:${timestampStr}`);
  if (!expectedSignature || expectedSignature.length !== signature.length) return false;
  if (!timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature))) return false;

  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return false;

  const elapsed = Date.now() - timestamp;
  return elapsed >= 0 && elapsed <= CONFIDENTIAL_WINDOW_MS;
}

/**
 * Server-side guard for confidential financial operations when MFA is enrolled.
 */
export async function requireMfaStepUpIfEnrolled(): Promise<{
  allowed: boolean;
  requiresEnrollment?: boolean;
  reason?: string;
}> {
  const session = await getAdminSession();
  if (!session) {
    return { allowed: false, reason: "Unauthorized: Administrator authentication required." };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { allowed: false, reason: "Authentication service unavailable." };
  }

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const hasVerifiedTotp = Boolean(factors?.totp?.some((f) => f.status === "verified"));

  if (!hasVerifiedTotp && !session.profile.mfa_enabled) {
    return {
      allowed: false,
      requiresEnrollment: true,
      reason: "MFA_ENROLLMENT_REQUIRED: Enrol TOTP MFA at /admin/system/security before accessing confidential records.",
    };
  }

  const active = await isMfaStepUpActive();
  if (!active) {
    return {
      allowed: false,
      reason: "MFA step-up verification required for confidential financial access.",
    };
  }

  return { allowed: true };
}

/**
 * Record a successful MFA step-up verification timestamp bound to the current session.
 */
export async function recordMfaStepUp(): Promise<boolean> {
  const session = await getAdminSession();
  if (!session) return false;

  const cookieStore = await cookies();
  const payload = `${session.user.id}:${Date.now()}`;
  const signature = signStepUpPayload(payload);
  if (!signature) return false;

  cookieStore.set(MFA_STEP_UP_COOKIE, `${payload}:${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60,
    path: "/",
  });

  return true;
}

export async function invalidateMfaStepUp(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(MFA_STEP_UP_COOKIE);
}

/**
 * Fetch current administrator's real TOTP MFA status and step-up state.
 */
export async function getMfaStatus(): Promise<MfaStatusSummary | null> {
  const session = await getAdminSession();
  if (!session) return null;

  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const totpList = (factors?.totp || []).map((f) => ({
    id: f.id,
    friendlyName: f.friendly_name || "Authenticator App",
    status: f.status,
  }));

  const stepUpActive = await isMfaStepUpActive();
  const signup = await getPublicSignupSetting();

  return {
    enrolled: totpList.some((f) => f.status === "verified"),
    factors: totpList,
    stepUpActive,
    email: session.profile.email,
    role: session.profile.role,
    mfaEnabledFlag: session.profile.mfa_enabled,
    publicSignUpDisabled: signup.disabled,
    publicSignUpStatusError: signup.error,
  };
}

/**
 * Enroll a new TOTP factor for the authenticated administrator.
 */
export async function enrollTotpFactor(): Promise<{
  success: boolean;
  factorId?: string;
  qrCode?: string;
  uri?: string;
  secret?: string;
  error?: string;
}> {
  const session = await getAdminSession();
  if (!session) {
    return { success: false, error: "Unauthorized: Administrator authentication required." };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { success: false, error: "Authentication service unavailable." };
  }

  try {
    // Clean up any stale unverified TOTP factors before enrolling a new one
    const { data: existing, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) return { success: false, error: listError.message };
    if (existing?.totp?.some((f) => f.status === "verified")) {
      return { success: false, error: "An authenticator is already enrolled. Use step-up verification or remove the existing factor first." };
    }
    for (const f of existing?.totp || []) {
      if (f.status !== "verified") {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Cenexa Admin Authenticator",
    });

    if (error || !data) {
      return { success: false, error: error?.message || "Failed to initiate MFA enrolment." };
    }

    return {
      success: true,
      factorId: data.id,
      qrCode: data.totp.qr_code,
      uri: data.totp.uri,
      secret: data.totp.secret,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to enroll MFA factor.",
    };
  }
}

/**
 * Verify a freshly enrolled TOTP factor and enable MFA on admin_profiles.
 */
export async function verifyTotpEnrollment(
  factorId: string,
  code: string
): Promise<{ success: boolean; error?: string }> {
  const session = await getAdminSession();
  if (!session) {
    return { success: false, error: "Unauthorized: Administrator authentication required." };
  }

  if (!code || !/^\d{6}$/.test(code.trim())) {
    return { success: false, error: "Please enter a valid 6-digit authenticator code." };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { success: false, error: "Authentication service unavailable." };
  }

  try {
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    const pendingFactor = factors?.totp?.find((factor) => factor.id === factorId);
    if (factorsError || !pendingFactor) return { success: false, error: "This MFA enrolment is no longer available. Start a new enrolment." };
    if (pendingFactor.status === "verified") return { success: false, error: "This authenticator is already verified. Use it for step-up access." };
    const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
      factorId,
    });
    if (challengeErr || !challenge) {
      return { success: false, error: challengeErr?.message || "Failed to create MFA challenge." };
    }

    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    if (verifyErr) {
      await writeMfaAudit(session.user.id, session.profile.email, "MFA_ENROLL_FAILED", {
        factorId,
      });
      return { success: false, error: "Invalid verification code. Please check your authenticator app." };
    }

    const adminDb = createAdminClient();
    if (adminDb) {
      await adminDb
        .from("admin_profiles")
        .update({ mfa_enabled: true } as never)
        .eq("id", session.user.id);
    }

    await recordMfaStepUp();
    await writeMfaAudit(session.user.id, session.profile.email, "MFA_ENROLLED", { factorId });
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "MFA enrolment verification failed.",
    };
  }
}

/**
 * Verify 6-digit TOTP code for MFA step-up verification using Supabase Auth MFA.
 */
export async function verifyTotpCode(code: string): Promise<{ success: boolean; error?: string }> {
  const trimmed = code?.trim() || "";
  if (!/^\d{6}$/.test(trimmed)) {
    return { success: false, error: "Please enter a valid 6-digit authenticator code." };
  }

  if (!isSupabaseConfigured()) {
    return { success: false, error: "Authentication service is not configured." };
  }

  const session = await getAdminSession();
  if (!session) {
    return { success: false, error: "Administrator session expired. Please sign in again." };
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return { success: false, error: "Authentication service unavailable." };
  }

  try {
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    const verifiedTotp = factors?.totp?.find((f) => f.status === "verified");
    if (factorsError || !verifiedTotp) {
      return {
        success: false,
        error: "No verified TOTP authenticator is enrolled. Please enroll MFA in System > Security first.",
      };
    }

    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId: verifiedTotp.id,
    });

    if (challengeError || !challenge) {
      return { success: false, error: "Failed to create TOTP challenge." };
    }

    const { data: verifyData, error: verifyError } = await supabase.auth.mfa.verify({
      factorId: verifiedTotp.id,
      challengeId: challenge.id,
      code: trimmed,
    });

    if (verifyError || !verifyData) {
      await writeMfaAudit(session.user.id, session.profile.email, "MFA_STEP_UP_FAILED");
      return { success: false, error: "Invalid authenticator code. Please check your app." };
    }

    await recordMfaStepUp();
    await writeMfaAudit(session.user.id, session.profile.email, "MFA_STEP_UP_VERIFIED");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "MFA verification failed.";
    return { success: false, error: msg };
  }
}
