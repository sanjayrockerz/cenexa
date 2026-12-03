import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const configuredSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!configuredSecret || authorization !== `Bearer ${configuredSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: "Supabase admin client unavailable" }, { status: 503 });
  const rpc = supabase as unknown as { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: number | null; error: { message: string } | null }> };
  const today = new Date().toISOString().slice(0, 10);
  const [{ data, error }, { data: expData, error: expError }] = await Promise.all([
    rpc.rpc("process_due_billing_schedules", { p_now: today, p_limit: 100 }),
    rpc.rpc("process_due_recurring_expenses", { p_now: today, p_limit: 100 }),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (expError) return NextResponse.json({ error: expError.message }, { status: 500 });
  return NextResponse.json({
    success: true,
    generated: Number(data || 0),
    recurringExpensesGenerated: Number(expData || 0),
    processedAt: new Date().toISOString(),
  });
}

export async function GET(request: Request) {
  return POST(request);
}
