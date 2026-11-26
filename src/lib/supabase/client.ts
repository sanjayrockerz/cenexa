import { createBrowserClient } from "@supabase/ssr";
import { Database } from "@/types/database.types";
import { env, isSupabaseConfigured } from "@/lib/env";

export function createClient() {
  if (!isSupabaseConfigured()) {
    // Return null or placeholder if Supabase keys are not set yet
    return null;
  }

  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export const getSupabaseClient = createClient;
