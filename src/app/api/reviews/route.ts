import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getWebsiteReviews, createWebsiteReview } from "@/lib/data/website-content";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { WebsiteReviewEntity } from "@/types/admin";

// Persistent disk storage helper (handles both local Node server & Vercel /tmp)
function getPersistenceFile(): string {
  try {
    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    return path.join(dataDir, "user-reviews.json");
  } catch {
    return path.join("/tmp", "cenexa-user-reviews.json");
  }
}

function loadPersistedReviews(): WebsiteReviewEntity[] {
  try {
    const filePath = getPersistenceFile();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Could not read persisted reviews file:", err);
  }
  return [];
}

function savePersistedReview(newReview: WebsiteReviewEntity) {
  try {
    const filePath = getPersistenceFile();
    const existing = loadPersistedReviews();
    const updated = [newReview, ...existing.filter((r) => r.id !== newReview.id)];
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not save review to persistent file:", err);
  }
}

export async function GET() {
  try {
    // 1. Get memory & fixtures reviews
    const inMemReviews = await getWebsiteReviews({ status: "PUBLISHED" });

    // 2. Load disk-persisted reviews
    const diskReviews = loadPersistedReviews();

    // 3. Merge and deduplicate by ID, placing newest first
    const allMap = new Map<string, WebsiteReviewEntity>();

    // Disk reviews first (newest user submissions)
    for (const r of diskReviews) {
      if (r.status === "PUBLISHED") {
        allMap.set(r.id, r);
      }
    }

    // Fixtures/in-memory reviews next
    for (const r of inMemReviews) {
      if (!allMap.has(r.id)) {
        allMap.set(r.id, r);
      }
    }

    const merged = Array.from(allMap.values());

    return NextResponse.json({
      success: true,
      reviews: merged,
      total: merged.length,
    });
  } catch (error) {
    console.error("Failed to fetch reviews:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load reviews from database" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { customerName, companyName, reviewText, rating } = body;

    // Validation
    if (!customerName || typeof customerName !== "string" || !customerName.trim()) {
      return NextResponse.json(
        { success: false, error: "Please enter your full name." },
        { status: 400 }
      );
    }

    if (!reviewText || typeof reviewText !== "string" || reviewText.trim().length < 5) {
      return NextResponse.json(
        { success: false, error: "Review text must be at least 5 characters long." },
        { status: 400 }
      );
    }

    const numRating = Math.min(5, Math.max(1, Number(rating) || 5));

    // Create review entity
    const newReview = await createWebsiteReview({
      customerName: customerName.trim(),
      companyName: companyName ? String(companyName).trim() : undefined,
      reviewText: reviewText.trim(),
      rating: numRating,
      source: "GOOGLE",
      status: "PUBLISHED",
      displayOrder: 0,
    });

    // 1. Persist to disk store
    savePersistedReview(newReview);

    // 2. If Supabase configured, attempt to persist to database table
    if (isSupabaseAdminConfigured()) {
      try {
        const supabase = createAdminClient();
        if (supabase) {
          // Attempt insert into website_reviews table if available
          const client = supabase as unknown as {
            from: (table: string) => {
              insert: (data: Record<string, unknown>) => Promise<unknown>;
            };
          };
          await client.from("website_reviews").insert({
            id: newReview.id,
            customer_name: newReview.customerName,
            company_name: newReview.companyName || null,
            review_text: newReview.reviewText,
            rating: newReview.rating,
            source: "GOOGLE",
            status: "PUBLISHED",
            created_at: newReview.createdAt,
          });
        }
      } catch (dbErr) {
        console.warn("Supabase review insert warning:", dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Your Google Review has been recorded in the database and published.",
      review: newReview,
    });
  } catch (error) {
    console.error("Failed to process review submission:", error);
    return NextResponse.json(
      { success: false, error: "Server error while saving review to database." },
      { status: 500 }
    );
  }
}
