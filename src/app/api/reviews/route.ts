import { NextResponse } from "next/server";
import { getWebsiteReviews, createWebsiteReview } from "@/lib/data/website-content";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const reviews = await getWebsiteReviews({ status: "PUBLISHED" });
    return NextResponse.json({
      success: true,
      reviews,
      total: reviews.length,
    });
  } catch (err) {
    console.error("Failed to fetch reviews from Supabase:", err);
    return NextResponse.json(
      { success: false, error: "Unable to load reviews from database.", reviews: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { customerName, companyName, reviewText, rating } = body;

    if (!customerName || !customerName.trim() || !reviewText || !reviewText.trim()) {
      return NextResponse.json(
        { success: false, error: "Customer name and review message are required." },
        { status: 400 }
      );
    }

    const numericRating = Number(rating);
    if (isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
      return NextResponse.json(
        { success: false, error: "Rating must be between 1 and 5 stars." },
        { status: 400 }
      );
    }

    const created = await createWebsiteReview(
      {
        customerName: customerName.trim(),
        companyName: companyName ? companyName.trim() : undefined,
        reviewText: reviewText.trim(),
        rating: numericRating,
        source: "GOOGLE",
        displayOrder: 0,
        status: "PUBLISHED",
      },
      { isPublicSubmission: true }
    );

    return NextResponse.json(
      {
        success: true,
        review: created,
        message: "Thank you! Your review has been published.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error submitting review:", err);
    return NextResponse.json(
      { success: false, error: "Unable to save review at this moment." },
      { status: 500 }
    );
  }
}
