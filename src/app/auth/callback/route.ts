import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { env, isSupabaseConfigured } from "@/lib/env";
import { isAllowedAdminEmail, sanitizeAdminRedirect } from "@/lib/auth/constants";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as
    | "recovery"
    | "magiclink"
    | "invite"
    | "email"
    | null;
  const defaultNext = type === "recovery" ? "/admin/reset-password" : "/admin";
  const nextPath = sanitizeAdminRedirect(searchParams.get("next") || defaultNext);

  const redirectToLogin = (errCode: string) => {
    const url = new URL("/admin/login", request.url);
    url.searchParams.set("error", errCode);
    return NextResponse.redirect(url);
  };

  if (!isSupabaseConfigured()) {
    return redirectToLogin("auth_not_configured");
  }

  const response = NextResponse.redirect(new URL(nextPath, request.url));

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          response.cookies.set({ name, value: "", ...options, maxAge: 0 });
        },
      },
    }
  );

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.user) {
      return redirectToLogin("recovery_link_expired");
    }

    if (!isAllowedAdminEmail(data.user.email) || !data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return redirectToLogin("unauthorized_google_account");
    }

    const { data: profileData, error: profileErr } = await supabase
      .from("admin_profiles")
      .select("id, role, is_active")
      .eq("id", data.user.id)
      .single();

    const profile = profileData as { id: string; role: string; is_active: boolean } | null;
    if (
      profileErr ||
      !profile ||
      !profile.is_active ||
      (profile.role !== "ADMIN" && profile.role !== "SUPER_ADMIN")
    ) {
      await supabase.auth.signOut();
      return redirectToLogin("unauthorized_google_account");
    }

    return response;
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      return redirectToLogin("recovery_link_expired");
    }
    return response;
  }

  return redirectToLogin("invalid_callback");
}
