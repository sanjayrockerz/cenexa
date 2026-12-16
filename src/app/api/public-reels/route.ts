import { NextRequest, NextResponse } from "next/server";
import { getPublicInstagramReels } from "@/lib/data/reels";
import type { ReelPlacement } from "@/types/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const rawPlacement = request.nextUrl.searchParams.get("placement");
    const placement: ReelPlacement =
      rawPlacement === "DIGITAL_MARKETING" ? "DIGITAL_MARKETING" : "HOMEPAGE";
    const payload = await getPublicInstagramReels(placement);
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("Failed to fetch public Instagram reels:", err);
    return NextResponse.json(
      { sectionVisible: false, reels: [] },
      { status: 500 }
    );
  }
}
