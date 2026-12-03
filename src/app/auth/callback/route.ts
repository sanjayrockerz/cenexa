import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { env, isSupabaseConfigured } from "@/lib/env";
import { sanitizeAdminRedirect } from "@/lib/auth/constants";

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
  const nextPath = sanitizeAdminRedirect(searchParams.get("next") || "/admin/reset-password");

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
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectToLogin("recovery_link_expired");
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
