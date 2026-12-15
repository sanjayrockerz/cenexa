import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/database.types";
import { env, isSupabaseAdminConfigured } from "@/lib/env";

/**
 * Privileged Supabase client using the Service Role Key.
 * NEVER import or expose this client to browser or public API routes.
 */
export function createAdminClient() {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }

  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        fetch: async (input, init) => {
          const startedAt = performance.now();
          const response = await fetch(input, init);
          if (process.env.PERF_DIAGNOSTICS === "1") {
            const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            const pathname = new URL(rawUrl).pathname;
            console.info("[perf:supabase]", JSON.stringify({
              method: init?.method ?? (input instanceof Request ? input.method : "GET"),
              pathname,
              status: response.status,
              durationMs: Math.round(performance.now() - startedAt),
              contentLength: response.headers.get("content-length"),
            }));
          }
          return response;
        },
      },
    }
  );
}
