import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const redirectPath = url.searchParams.get("redirect") || "/admin";
  const redirectUrl = new URL(redirectPath, request.url);

  const response = NextResponse.redirect(redirectUrl, { status: 303 });

  response.cookies.set("cenexa_admin_demo_session", "authenticated_admin", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 8, // 8 hours
    path: "/",
  });

  return response;
}

export async function POST(request: Request) {
  return GET(request);
}

