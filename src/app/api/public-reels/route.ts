import { NextResponse } from "next/server";
import { getPublicInstagramReels } from "@/lib/data/reels";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await getPublicInstagramReels();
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
