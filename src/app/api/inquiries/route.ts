import { NextRequest, NextResponse } from "next/server";
import { createInquiry, getInquiries } from "@/lib/data/inquiries";

export async function GET() {
  try {
    const list = await getInquiries();
    return NextResponse.json({ success: true, inquiries: list });
  } catch (error) {
    console.error("GET /api/inquiries error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch inquiries" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, businessName, phone, email, country, services, budgetRange, message } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { success: false, error: "Full name is required" },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { success: false, error: "Valid email address is required" },
        { status: 400 }
      );
    }

    if (!phone || typeof phone !== "string" || phone.trim().length < 5) {
      return NextResponse.json(
        { success: false, error: "Valid phone number is required" },
        { status: 400 }
      );
    }

    if (!country || typeof country !== "string" || !country.trim()) {
      return NextResponse.json(
        { success: false, error: "Country selection is required" },
        { status: 400 }
      );
    }

    if (!Array.isArray(services) || services.length === 0) {
      return NextResponse.json(
        { success: false, error: "Please select at least one service" },
        { status: 400 }
      );
    }

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Project description is required" },
        { status: 400 }
      );
    }

    const inquiry = await createInquiry({
      name: name.trim(),
      businessName: businessName?.trim() || undefined,
      phone: phone.trim(),
      email: email.trim(),
      country: country.trim(),
      services,
      budgetRange: budgetRange?.trim() || undefined,
      message: message.trim(),
    });

    return NextResponse.json({ success: true, inquiry }, { status: 201 });
  } catch (error) {
    console.error("POST /api/inquiries error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error submitting inquiry" },
      { status: 500 }
    );
  }
}
