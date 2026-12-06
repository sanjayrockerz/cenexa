import { NextResponse } from "next/server";
import { createInquiry } from "@/lib/data/inquiries";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { fullName: submittedFullName, name, businessName, email, phone, country, budget, services, message } = body;
    const fullName = submittedFullName ?? name;

    if (!fullName || !fullName.trim() || !phone || !phone.trim() || !message || !message.trim()) {
      return NextResponse.json(
        { success: false, error: "Full name, phone number, and project summary are required." },
        { status: 400 }
      );
    }

    const serviceInterest =
      Array.isArray(services) && services.length > 0 ? services.join(", ") : "General Consultation";

    const fullDetails = [
      country ? `Country: ${country}` : null,
      budget ? `Budget: ${budget}` : null,
      `Message: ${message.trim()}`,
    ]
      .filter(Boolean)
      .join(" | ");

    const created = await createInquiry({
      fullName: fullName.trim(),
      companyName: businessName ? businessName.trim() : undefined,
      phone: phone.trim(),
      email: email ? email.trim() : undefined,
      serviceInterest,
      message: fullDetails,
    });

    return NextResponse.json(
      {
        success: true,
        inquiry: created,
        message: "Inquiry saved successfully.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error submitting inquiry:", err);
    return NextResponse.json(
      { success: false, error: "Unable to save inquiry." },
      { status: 500 }
    );
  }
}
