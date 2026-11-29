import { NextResponse } from "next/server";
import { getWebsitePublicSettings } from "@/lib/data/website-content";

export async function GET() {
  try {
    const settings = await getWebsitePublicSettings();
    return NextResponse.json({
      instagramVisible: settings.instagramVisible ?? true,
      testimonialsSectionVisible: settings.testimonialsSectionVisible ?? true,
      reviewsSectionVisible: settings.reviewsSectionVisible ?? true,
      mainOfficeAddress: settings.mainOfficeAddress,
      secondaryOfficeAddress: settings.secondaryOfficeAddress,
      companyDescription: settings.companyDescription,
    });
  } catch {
    return NextResponse.json({ instagramVisible: true }, { status: 200 });
  }
}
