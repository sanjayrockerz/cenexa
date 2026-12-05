"use server";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { isAllowedAdminEmail } from "./constants";

export interface AuthResult {
  success: boolean;
  error?: string;
  requiresMfa?: boolean;
}

const MFA_STEP_UP_COOKIE = "cenexa_admin_mfa_step_up";

/**
 * Production email/password sign-in server action for Cenexa Admin Portal.
 * Exclusively authorizes cenexasystems@gmail.com with a verified Supabase Auth identity
 * and an active admin_profiles record.
 */
export async function signInWithEmail(formData: FormData): Promise<AuthResult> {
  try {
    const rawEmail = formData.get("email");
    const rawPassword = formData.get("password");

    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const password = typeof rawPassword === "string" ? rawPassword.trim() : "";

    if (!email || !password) {
      return { success: false, error: "Email and password are required." };
    }

    if (!isAllowedAdminEmail(email)) {
      return {
        success: false,
        error: "Access denied: This account is not authorized for the Cenexa Admin Portal.",
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        success: false,
        error: "Authentication service is not configured. Please contact the system administrator.",
      };
    }

    const supabase = await createServerSupabase();
    if (!supabase) {
      return { success: false, error: "Unable to initialize authentication client." };
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData?.user) {
      return {
        success: false,
        error: authError?.message || "Invalid email or password.",
      };
    }

    if (!isAllowedAdminEmail(authData.user.email) || !authData.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Access denied: Administrator email must be verified and authorized.",
      };
    }

    const { data: profileData, error: profileErr } = await supabase
      .from("admin_profiles")
      .select("id, role, is_active, mfa_enabled")
      .eq("id", authData.user.id)
      .single();

    const profile = profileData as {
      id: string;
      role: string;
      is_active: boolean;
      mfa_enabled: boolean;
    } | null;

    if (profileErr || !profile || !profile.is_active || profile.role !== "SUPER_ADMIN") {
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Access denied: Account does not have an active SUPER_ADMIN profile.",
      };
    }

    const { data: factors } = await supabase.auth.mfa.listFactors();
    const hasEnrolledMfa = factors?.totp?.some((f) => f.status === "verified");

    if (hasEnrolledMfa || profile.mfa_enabled) {
      return { success: true, requiresMfa: true };
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("Critical signInWithEmail error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Authentication error occurred.",
    };
  }
}

/**
 * Sign out administrator, clearing Supabase session & MFA step-up cookie.
 */
export async function signOutAdmin(): Promise<void> {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createServerSupabase();
      if (supabase) {
        await supabase.auth.signOut();
      }
    }
  } catch (err) {
    console.warn("Sign out Supabase error:", err);
  }

  const cookieStore = await cookies();
  cookieStore.delete(MFA_STEP_UP_COOKIE);

  redirect("/admin/login");
}

/**
 * Verify administrator session on the server using Supabase Auth + admin_profiles.
 */
const loadCachedAdminSession = cache(async () => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createServerSupabase();
    if (!supabase) return null;

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !isAllowedAdminEmail(user.email) || !user.email_confirmed_at) {
      return null;
    }

    const { data: profileData } = await supabase
      .from("admin_profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const profile = profileData as {
      id: string;
      email: string;
      full_name: string;
      role: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN";
      business_division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
      is_active: boolean;
      mfa_enabled: boolean;
    } | null;

    if (!profile || !profile.is_active || profile.role !== "SUPER_ADMIN") {
      return null;
    }

    return {
      user,
      profile,
      isDemo: false,
    };
  } catch {
    return null;
  }
});

export async function getAdminSession() {
  return loadCachedAdminSession();
}

/**
 * Request a password recovery email for the authorized administrator account.
 * Never discloses whether an unauthorized email exists.
 */
export async function requestPasswordReset(
  rawEmail: string
): Promise<{ success: boolean; message: string }> {
  const genericMessage =
    "If that email is registered as an authorized Cenexa administrator, a password recovery link has been sent.";
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

  if (!email || !email.includes("@")) {
    return { success: false, message: "Please enter a valid email address." };
  }

  if (!isAllowedAdminEmail(email) || !isSupabaseConfigured()) {
    return { success: true, message: genericMessage };
  }

  try {
    const supabase = await createServerSupabase();
    if (!supabase) {
      return { success: true, message: genericMessage };
    }

    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    const proto = hdrs.get("x-forwarded-proto") || (host?.includes("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https");
    const origin = host ? `${proto}://${host}` : undefined;

    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: origin ? `${origin}/auth/callback?next=/admin/reset-password` : undefined,
    });
  } catch (err) {
    console.warn("Password reset request error:", err);
  }

  return { success: true, message: genericMessage };
}

/**
 * Update password for the currently authenticated recovery/admin session.
 */
export async function updateAdminPassword(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const password = typeof newPassword === "string" ? newPassword.trim() : "";
  if (password.length < 8) {
    return { success: false, error: "New password must be at least 8 characters long." };
  }

  const session = await getAdminSession();
  if (!session) {
    return {
      success: false,
      error: "Recovery session is invalid or expired. Please request a new password reset link.",
    };
  }

  try {
    const supabase = await createServerSupabase();
    if (!supabase) {
      return { success: false, error: "Authentication client unavailable." };
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { success: false, error: error.message };
    }

    const adminDb = createAdminClient();
    if (adminDb) {
      await adminDb.from("audit_logs").insert({
        actor_id: session.user.id,
        actor_email: session.profile.email,
        action: "PASSWORD_UPDATED",
        entity_type: "AUTH",
        entity_id: session.user.id,
        metadata: { via: "reset_password" },
      } as never);
    }

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update password.",
    };
  }
}
