import { NextResponse } from "next/server";

/** Public enquiries are now composed in WhatsApp and are not persisted here. */
export function POST() {
  return NextResponse.json(
    { success: false, error: "Project enquiries are now sent through WhatsApp." },
    { status: 410 },
  );
}
