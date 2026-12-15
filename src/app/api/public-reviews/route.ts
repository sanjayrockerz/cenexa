import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { starterGoogleReviews } from "@/lib/data/starter-google-reviews";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = createAdminClient();
    if (!admin) return NextResponse.json({ reviews: [], starterContent: false }, { headers: { "Cache-Control": "no-store" } });
    const [{ data, error }, { data: configuredRows, error: namesError }] = await Promise.all([admin
      .from("website_reviews")
      .select("id,customer_name,review_text,rating,avatar_url,display_order")
      .eq("status", "PUBLISHED")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false }), admin.from("website_reviews").select("customer_name")]);
    if (error || namesError) throw error || namesError;
    const configuredNames = new Set((configuredRows || []).map((row) => row.customer_name.trim().toLowerCase()));
    const reviews = (data || []).map((review) => ({
      id: review.id,
      customerName: review.customer_name,
      reviewText: review.review_text,
      rating: review.rating,
      avatarUrl: review.avatar_url || undefined,
      displayOrder: review.display_order,
    }));
    const missingStarterReviews = starterGoogleReviews
      .filter((review) => !configuredNames.has(review.customer_name.trim().toLowerCase()))
      .map((review) => ({ id: review.id, customerName: review.customer_name, reviewText: review.review_text, rating: review.rating, avatarUrl: review.avatar_url, displayOrder: review.display_order }));
    return NextResponse.json({ reviews: [...reviews, ...missingStarterReviews].sort((a, b) => a.displayOrder - b.displayOrder), starterContent: missingStarterReviews.length > 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Reviews are temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
