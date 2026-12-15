import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { starterGoogleReviews } from "@/lib/data/starter-google-reviews";

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Review management is unavailable." }, { status: 503 });
  const { data: existing, error: lookupError } = await db.from("website_reviews").select("customer_name");
  if (lookupError) return NextResponse.json({ error: "Could not check existing review records." }, { status: 500 });
  const existingNames = new Set((existing || []).map((review) => review.customer_name.trim().toLowerCase()));
  const rows = starterGoogleReviews.filter((review) => !existingNames.has(review.customer_name.trim().toLowerCase())).map((review) => ({ ...review, source: "GOOGLE", status: "PUBLISHED", company_name: null, original_review_url: null }));
  if (!rows.length) return NextResponse.json({ success: true, imported: 0, skipped: starterGoogleReviews.length });
  const { error } = await db.from("website_reviews").upsert(rows as never, { onConflict: "id", ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: "Could not add the supplied review cards." }, { status: 500 });
  await db.from("audit_logs").insert({ actor_id: auth.actorId, actor_email: auth.actorEmail, action: "IMPORT_STARTER_GOOGLE_REVIEWS", entity_type: "WEBSITE", metadata: { count: rows.length } } as never);
  return NextResponse.json({ success: true, imported: rows.length, skipped: starterGoogleReviews.length - rows.length });
}
