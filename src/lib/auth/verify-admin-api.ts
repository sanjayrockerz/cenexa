import { type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { env, isSupabaseConfigured } from "@/lib/env";
import { isAllowedAdminEmail } from "./constants";

export async function verifyAdminApiRequest(
  request: NextRequest
): Promise<{ authorized: boolean; actorEmail?: string; actorId?: string }> {
  if (!isSupabaseConfigured()) {
    return { authorized: false };
  }

  try {
    const supabase = createServerClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value;
          },
          set() {},
          remove() {},
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !isAllowedAdminEmail(user.email) || !user.email_confirmed_at) {
      return { authorized: false };
    }

    const { data: profile } = await supabase
      .from("admin_profiles")
      .select("id, role, is_active")
      .eq("id", user.id)
      .single();

    if (
      !profile ||
      !(profile as { is_active: boolean; role: string }).is_active ||
      (profile as { is_active: boolean; role: string }).role !== "SUPER_ADMIN"
    ) {
      return { authorized: false };
    }

    return {
      authorized: true,
      actorEmail: user.email || undefined,
      actorId: user.id,
    };
  } catch {
    return { authorized: false };
  }
}
