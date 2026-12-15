import "server-only";
import { getAdminSession } from "./actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createAuthenticatedClient } from "@/lib/supabase/server";

export async function requireAdminSession() {
  const startedAt = performance.now();
  const session = await getAdminSession();
  if (process.env.PERF_DIAGNOSTICS === "1") console.info("[perf:auth]", JSON.stringify({ stage: "getAdminSession", durationMs: Math.round(performance.now() - startedAt), authenticated: Boolean(session) }));
  if (!session) {
    throw new Error("Unauthorized: Administrator authentication required.");
  }
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }
  return { session, supabase };
}

/**
 * Returns both the privileged read client and the cookie-authenticated client.
 * Financial SECURITY DEFINER RPCs must use the latter so auth.uid() and the
 * active-admin checks see the verified administrator's JWT.
 */
export async function requireAdminRpcSession() {
  const { session, supabase } = await requireAdminSession();
  const rpcSupabase = await createAuthenticatedClient();
  if (!rpcSupabase) {
    throw new Error("The authenticated administrator connection is unavailable. Please sign in again.");
  }
  return { session, supabase, rpcSupabase };
}
