import "server-only";
import { getAdminSession } from "./actions";
import { createAdminClient } from "@/lib/supabase/admin";

export async function requireAdminSession() {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized: Administrator authentication required.");
  }
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }
  return { session, supabase };
}
