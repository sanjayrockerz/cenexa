import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export async function generateNextCode(
  supabase: SupabaseClient<Database>,
  table: string,
  column: string,
  prefix: string,
  padLength = 4
): Promise<string> {
  const { data } = await supabase
    .from(table as never)
    .select(column)
    .order("created_at", { ascending: false })
    .limit(50);

  let maxNum = 0;
  const rows = (data || []) as Record<string, unknown>[];
  for (const row of rows) {
    const val = String(row[column] || "");
    const match = val.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(padLength, "0")}`;
}
