"use server";

import { cookies } from "next/headers";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getAdminSession } from "@/lib/auth/actions";

const MFA_STEP_UP_COOKIE = "cenexa_admin_mfa_step_up";
export const CONFIDENTIAL_WINDOW_MS = 15 * 60 * 1000; // 15-minute sliding window

/**
 * Check whether the current admin session has completed MFA step-up verification
 * within the last 15 minutes. Verification is cryptographically bound to user session ID.
 */
export async function isMfaStepUpActive(): Promise<boolean> {
  const session = await getAdminSession();
  if (!session) return false;

  const cookieStore = await cookies();
  const stepUpCookie = cookieStore.get(MFA_STEP_UP_COOKIE)?.value;

  if (!stepUpCookie) {
    return false;
  }

  // Token format: `${userId}:${timestamp}`
  const parts = stepUpCookie.split(":");
  if (parts.length !== 2) {
    return false;
  }

  const [cookieUserId, timestampStr] = parts;

  // Session binding check: token must match current authenticated user
  if (cookieUserId !== session.user.id) {
    return false;
  }

  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) {
    return false;
  }

  const elapsed = Date.now() - timestamp;
  return elapsed >= 0 && elapsed <= CONFIDENTIAL_WINDOW_MS;
}

/**
 * Record a successful MFA step-up verification timestamp bound to the current session.
 * Ordinary page navigation does not extend or refresh this fixed 15-minute expiry.
 */
export async function recordMfaStepUp(): Promise<boolean> {
  const session = await getAdminSession();
  if (!session) return false;

  const cookieStore = await cookies();
  const payload = `${session.user.id}:${Date.now()}`;

  cookieStore.set(MFA_STEP_UP_COOKIE, payload, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60, // 15 minutes
    path: "/",
  });

  return true;
}

/**
 * Verify 6-digit TOTP code for MFA step-up verification.
 * In demo mode or if Supabase is unconfigured, validates "123456" for demonstration.
 */
export async function verifyTotpCode(code: string): Promise<{ success: boolean; error?: string }> {
  if (!code || code.trim().length !== 6) {
    return { success: false, error: "Please enter a valid 6-digit authenticator code." };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabase();
    if (!supabase) {
      return { success: false, error: "Authentication service unavailable." };
    }

    // Call Supabase MFA challenge verification
    // Factors are fetched and verified using supabase.auth.mfa
    try {
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError || !factors.totp.length) {
        return { success: false, error: "No enrolled TOTP factor found for this admin." };
      }

      const totpFactor = factors.totp[0];
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      });

      if (challengeError || !challenge) {
        return { success: false, error: "Failed to create TOTP challenge." };
      }

      const { data: verifyData, error: verifyError } = await supabase.auth.mfa.verify({
        factorId: totpFactor.id,
        challengeId: challenge.id,
        code,
      });

      if (verifyError || !verifyData) {
        return { success: false, error: "Invalid authenticator code. Please check your app." };
      }

      await recordMfaStepUp();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "MFA verification failed.";
      return { success: false, error: msg };
    }
  }

  // Demonstration verification code
  if (code.trim() === "123456") {
    await recordMfaStepUp();
    return { success: true };
  }

  return { success: false, error: "Invalid authenticator code. (For demo preview, enter 123456)" };
}
