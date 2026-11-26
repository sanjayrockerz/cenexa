"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export interface AuthResult {
  success: boolean;
  error?: string;
  requiresMfa?: boolean;
  isDemo?: boolean;
}

const DEMO_ADMIN_COOKIE = "cenexa_admin_demo_session";
const MFA_STEP_UP_COOKIE = "cenexa_admin_mfa_step_up";

/**
 * Real email/password sign-in server action for Cenexa Admin Portal.
 * Verifies email/password and enforces admin role membership.
 */
export async function signInWithEmail(formData: FormData): Promise<AuthResult> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { success: false, error: "Email and password are required." };
  }

  // If Supabase is configured in environment, execute full production authentication
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabase();
    if (!supabase) {
      return { success: false, error: "Internal authentication service error." };
    }

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData.user) {
      // Generic non-enumerating error message
      return { success: false, error: "Invalid credentials or unauthorized account." };
    }

    // Role verification: check admin_profiles table
    const { data: profileData, error: profileError } = await supabase
      .from("admin_profiles")
      .select("id, role, is_active, mfa_enabled")
      .eq("id", authData.user.id)
      .single();

    const profile = profileData as { id: string; role: string; is_active: boolean; mfa_enabled: boolean } | null;

    if (profileError || !profile || !profile.is_active) {
      await supabase.auth.signOut();
      return { success: false, error: "Access denied: Account is not an active agency admin." };
    }

    // Check actual verified MFA factors directly from Supabase Auth service
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const hasEnrolledMfa = factors?.totp?.some((f) => f.status === "verified");

    if (hasEnrolledMfa || profile.mfa_enabled) {
      return { success: true, requiresMfa: true };
    }

    return { success: true };

    return { success: true };
  }

  // Local demo fallback when remote Supabase credentials are not yet supplied
  // Allows the demonstration workspace to function securely while preserving all production code paths
  if (email.toLowerCase() === "admin@cenexa.com" && password.length >= 6) {
    const cookieStore = await cookies();
    cookieStore.set(DEMO_ADMIN_COOKIE, "authenticated_admin", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 8, // 8 hours
      path: "/",
    });

    return { success: true, isDemo: true };
  }

  return { success: false, error: "Invalid email or password." };
}

/**
 * Sign out administrator, clearing Supabase session & local auth cookies.
 */
export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }

  const cookieStore = await cookies();
  cookieStore.delete(DEMO_ADMIN_COOKIE);
  cookieStore.delete(MFA_STEP_UP_COOKIE);

  redirect("/admin/login");
}

/**
 * Verify administrator session on the server.
 */
export async function getAdminSession() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabase();
    if (!supabase) return null;

    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data: profileData } = await supabase
      .from("admin_profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const profile = profileData as { id: string; email: string; full_name: string; role: "SUPER_ADMIN" | "FINANCE_ADMIN" | "OPS_ADMIN"; business_division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT"; is_active: boolean; mfa_enabled: boolean } | null;

    if (!profile || !profile.is_active) return null;

    return {
      user,
      profile,
      isDemo: false,
    };
  }

  // Demo fallback
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get(DEMO_ADMIN_COOKIE)?.value;
  if (demoCookie === "authenticated_admin") {
    return {
      user: { id: "demo-admin-id", email: "admin@cenexa.com" },
      profile: {
        id: "demo-admin-id",
        email: "admin@cenexa.com",
        full_name: "Cenexa Operations Admin",
        role: "SUPER_ADMIN" as const,
        business_division: "COMBINED" as const,
        is_active: true,
        mfa_enabled: false,
      },
      isDemo: true,
    };
  }

  return null;
}
