import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ error: "Individual public review cards have been retired." }, { status: 410 });
}

export async function POST() {
  return NextResponse.json({ error: "Use the official Google listing to submit a review." }, { status: 405 });
}
