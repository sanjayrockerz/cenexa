import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { env, isSupabaseConfigured } from "@/lib/env";
import { isAllowedAdminEmail } from "@/lib/auth/constants";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only protect /admin routes, excluding /admin/login and /admin/reset-password
  if (
    !pathname.startsWith("/admin") ||
    pathname === "/admin/login" ||
    pathname === "/admin/reset-password"
  ) {
    return NextResponse.next();
  }

  const applyAdminSecurityHeaders = (res: NextResponse) => {
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("X-Frame-Options", "DENY");
    res.headers.set("X-Content-Type-Options", "nosniff");
    return res;
  };

  if (isSupabaseConfigured()) {
    try {
      let response = NextResponse.next({
        request: {
          headers: request.headers,
        },
      });

      const supabase = createServerClient(
        env.NEXT_PUBLIC_SUPABASE_URL!,
        env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            get(name: string) {
              return request.cookies.get(name)?.value;
            },
            set(name: string, value: string, options: CookieOptions) {
              request.cookies.set(name, value);
              response = NextResponse.next({
                request: {
                  headers: request.headers,
                },
              });
              response.cookies.set({ name, value, ...options });
            },
            remove(name: string, options: CookieOptions) {
              request.cookies.delete(name);
              response = NextResponse.next({
                request: {
                  headers: request.headers,
                },
              });
              response.cookies.set({ name, value: "", ...options, maxAge: 0 });
            },
          },
        }
      );

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && isAllowedAdminEmail(user.email) && user.email_confirmed_at) {
        const { data: profile } = await supabase
          .from("admin_profiles")
          .select("id, role, is_active")
          .eq("id", user.id)
          .single();

        if (
          profile &&
          (profile as { is_active: boolean; role: string }).is_active &&
          (profile as { is_active: boolean; role: string }).role === "SUPER_ADMIN"
        ) {
          return applyAdminSecurityHeaders(response);
        }
      }
    } catch {
      // Fall through to login redirect
    }
  }

  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("redirect", pathname);
  const redirectRes = NextResponse.redirect(loginUrl);
  redirectRes.cookies.delete("cenexa_admin_demo_session");
  return applyAdminSecurityHeaders(redirectRes);
}

export const config = {
  matcher: ["/admin/:path*"],
};
