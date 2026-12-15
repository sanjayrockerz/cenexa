import { NextResponse } from "next/server";
import { createInquiry } from "@/lib/data/inquiries";
import { z } from "zod";
import { inquiryReference } from "@/lib/public-references";

const inquirySchema = z.object({
  submissionId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  businessName: z.string().trim().max(160).optional().or(z.literal("")),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().regex(/^\+?[\d\s().-]{7,24}$/),
  country: z.string().trim().min(2).max(80),
  budget: z.string().trim().max(80).optional(),
  services: z.array(z.enum(["Website Development", "Custom Software", "Billing Software", "AI Automation", "WhatsApp Chatbot", "Meta Advertising"])).min(1).max(6),
  message: z.string().trim().min(5).max(3000),
  consent: z.literal(true),
});

export async function POST(req: Request) {
  try {
    let body: unknown;
    try { body = await req.json(); }
    catch { return NextResponse.json({ success: false, error: "The enquiry could not be read. Please review the form and try again." }, { status: 400 }); }
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Check your name, email, phone, service selection and project details before submitting." }, { status: 400 });
    }
    const { submissionId, fullName, businessName, email, phone, country, budget, services, message } = parsed.data;

    const created = await createInquiry({
      submissionId,
      fullName,
      companyName: businessName || undefined,
      phone,
      email: email.toLowerCase(),
      country,
      budgetRange: budget,
      services,
      serviceInterest: services.join(", "),
      message,
    });
    const reference = inquiryReference(created.id, created.createdAt);

    return NextResponse.json(
      {
        success: true,
        inquiry: {
          reference,
          name: created.name,
          businessName: created.businessName,
          phone: created.phone,
          email: created.email,
          country: created.country,
          services: created.services,
          budgetRange: created.budgetRange,
          message: created.message,
          createdAt: created.createdAt,
        },
        message: "Inquiry saved successfully.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error submitting inquiry:", err);
    return NextResponse.json(
      { success: false, error: "We could not save your enquiry. Your details are still here. Please try again." },
      { status: 500 }
    );
  }
}
