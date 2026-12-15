import "server-only";
import { getAdminSession } from "./actions";
import { createAdminClient } from "@/lib/supabase/admin";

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
