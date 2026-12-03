import { NextResponse } from "next/server";

export async function GET() {
  const res = NextResponse.json(
    { error: "Demo authentication is disabled in production." },
    { status: 410 }
  );
  res.cookies.delete("cenexa_admin_demo_session");
  return res;
}

export async function POST() {
  return GET();
}
