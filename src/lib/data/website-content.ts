"use server";

import type {
  WebsiteReviewEntity,
  VideoTestimonialEntity,
  WebsitePublicSettingsEntity,
  WebsiteContentStatus,
} from "@/types/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";
import { starterGoogleReviews } from "@/lib/data/starter-google-reviews";

export interface ReviewFilters {
  status?: WebsiteContentStatus | "ALL";
  source?: "GOOGLE" | "DIRECT" | "OTHER" | "ALL";
  search?: string;
}

export interface VideoFilters {
  status?: WebsiteContentStatus | "ALL";
  search?: string;
}

function getSupabaseOrThrow() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }
  return supabase;
}

function mapReviewRow(r: Record<string, unknown>): WebsiteReviewEntity {
  return {
    id: String(r.id),
    customerName: String(r.customer_name),
    companyName: r.company_name ? String(r.company_name) : undefined,
    reviewText: String(r.review_text),
    rating: Number(r.rating || 5),
    source: String(r.source || "GOOGLE") as WebsiteReviewEntity["source"],
    originalReviewUrl: r.original_review_url ? String(r.original_review_url) : undefined,
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    displayOrder: Number(r.display_order || 0),
    status: String(r.status || "DRAFT") as WebsiteContentStatus,
    verifiedBy: r.verified_by ? String(r.verified_by) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapVideoRow(r: Record<string, unknown>): VideoTestimonialEntity {
  return {
    id: String(r.id),
    customerName: String(r.customer_name),
    companyName: r.company_name ? String(r.company_name) : undefined,
    videoTitle: String(r.video_title),
    description: r.description ? String(r.description) : undefined,
    videoUrl: String(r.video_url),
    thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : undefined,
    videoDurationSeconds:
      r.video_duration_seconds !== null && r.video_duration_seconds !== undefined
        ? Number(r.video_duration_seconds)
        : undefined,
    displayOrder: Number(r.display_order || 0),
    status: String(r.status || "DRAFT") as WebsiteContentStatus,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapSettingsRow(r: Record<string, unknown>): WebsitePublicSettingsEntity {
  const configuredEmail = String(r.official_contact_email || "").trim();
  return {
    id: String(r.id),
    whatsappNumber: String(r.whatsapp_number || "9994981576"),
    whatsappCountryCode: String(r.whatsapp_country_code || "+91"),
    officialContactEmail: !configuredEmail || configuredEmail === "contact@cenexasystems.com" ? COMPANY_PUBLIC_EMAIL : configuredEmail,
    officialPhone: String(r.official_phone || "+91 99949 81576"),
    socialLinks: (r.social_links as WebsitePublicSettingsEntity["socialLinks"]) || {},
    careersJobFormUrl: String(r.careers_job_form_url || ""),
    careersInternshipFormUrl: String(r.careers_internship_form_url || ""),
    consultationBookingUrl: String(r.consultation_booking_url || "/contact"),
    reviewsSectionVisible: r.reviews_section_visible !== false,
    reviewImageUrl: String(r.review_image_url || ""),
    reviewImagePath: String(r.review_image_path || ""),
    reviewImageAlt: String(r.review_image_alt || "Customer reviews shared on the Cenexa Systems Google Business Profile."),
    reviewImageWidth: Number(r.review_image_width || 1672),
    reviewImageHeight: Number(r.review_image_height || 941),
    googleReviewWriteUrl: String(r.google_review_write_url || ""),
    googleReviewsViewUrl: String(r.google_reviews_view_url || ""),
    testimonialsSectionVisible: r.testimonials_section_visible !== false,
    instagramReelsSectionVisible: r.instagram_reels_section_visible !== false,
    instagramVisible: true,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

// ==============================================================================
// 1. GOOGLE REVIEWS REPOSITORY
// ==============================================================================

export async function getWebsiteReviews(
  filters?: ReviewFilters
): Promise<WebsiteReviewEntity[]> {
  const supabase = getSupabaseOrThrow();

  let query = supabase
    .from("website_reviews")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "ALL") {
    query = query.eq("status", filters.status);
  }
  if (filters?.source && filters.source !== "ALL") {
    query = query.eq("source", filters.source);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch reviews: ${error.message}`);

  let list = ((data || []) as Record<string, unknown>[]).map(mapReviewRow);
  if (filters?.search && filters.search.trim() !== "") {
    const q = filters.search.toLowerCase().trim();
    list = list.filter(
      (r) =>
        r.customerName.toLowerCase().includes(q) ||
        (r.companyName && r.companyName.toLowerCase().includes(q)) ||
        r.reviewText.toLowerCase().includes(q)
    );
  }

  return list;
}

export async function getWebsiteReviewById(id: string): Promise<WebsiteReviewEntity | null> {
  const supabase = getSupabaseOrThrow();
  const { data, error } = await supabase
    .from("website_reviews")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapReviewRow(data as Record<string, unknown>) : null;
}

export async function createWebsiteReview(
  data: Omit<WebsiteReviewEntity, "id" | "createdAt" | "updatedAt">,
  options?: { isPublicSubmission?: boolean }
): Promise<WebsiteReviewEntity> {
  if (!options?.isPublicSubmission) {
    await requireAdminSession();
  }
  const supabase = getSupabaseOrThrow();

  const { data: inserted, error } = await supabase
    .from("website_reviews")
    .insert({
      customer_name: data.customerName,
      company_name: data.companyName || null,
      review_text: data.reviewText,
      rating: data.rating,
      source: data.source,
      original_review_url: data.originalReviewUrl || null,
      avatar_url: data.avatarUrl || null,
      display_order: data.displayOrder ?? 0,
      status: data.status,
    } as never)
    .select("*")
    .single();

  if (error || !inserted) throw new Error(error?.message || "Failed to save review.");

  const mapped = mapReviewRow(inserted as Record<string, unknown>);
  await recordAudit({
    action: "CREATE_WEBSITE_REVIEW",
    entityType: "WEBSITE",
    entityId: mapped.id,
    metadata: { customerName: mapped.customerName, rating: mapped.rating },
  });

  return mapped;
}

export async function updateWebsiteReview(
  id: string,
  data: Partial<Omit<WebsiteReviewEntity, "id" | "createdAt">>
): Promise<WebsiteReviewEntity | null> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (data.customerName !== undefined) patch.customer_name = data.customerName;
  if (data.companyName !== undefined) patch.company_name = data.companyName || null;
  if (data.reviewText !== undefined) patch.review_text = data.reviewText;
  if (data.rating !== undefined) patch.rating = data.rating;
  if (data.source !== undefined) patch.source = data.source;
  if (data.originalReviewUrl !== undefined) patch.original_review_url = data.originalReviewUrl || null;
  if (data.displayOrder !== undefined) patch.display_order = data.displayOrder;
  if (data.status !== undefined) patch.status = data.status;

  const { data: updated, error } = await supabase
    .from("website_reviews")
    .update(patch as never)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!updated) return null;

  await recordAudit({
    action: "UPDATE_WEBSITE_REVIEW",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { changes: Object.keys(data) },
  });

  return mapReviewRow(updated as Record<string, unknown>);
}

export async function deleteWebsiteReview(id: string): Promise<boolean> {
  const { supabase } = await requireAdminSession();
  const { data: current, error: readError } = await supabase.from("website_reviews").select("customer_name").eq("id", id).maybeSingle();
  if (readError) throw new Error(readError.message);
  const isSuppliedReview = starterGoogleReviews.some((review) => review.customer_name.trim().toLowerCase() === current?.customer_name.trim().toLowerCase());
  const { error } = isSuppliedReview
    ? await supabase.from("website_reviews").update({ status: "ARCHIVED", updated_at: new Date().toISOString() } as never).eq("id", id)
    : await supabase.from("website_reviews").delete().eq("id", id);
  if (error) throw new Error(error.message);

  await recordAudit({ action: isSuppliedReview ? "ARCHIVE_WEBSITE_REVIEW" : "DELETE_WEBSITE_REVIEW", entityType: "WEBSITE", entityId: id });
  return true;
}

// ==============================================================================
// 2. VIDEO TESTIMONIALS REPOSITORY
// ==============================================================================

export async function getVideoTestimonials(
  filters?: VideoFilters
): Promise<VideoTestimonialEntity[]> {
  const supabase = getSupabaseOrThrow();

  let query = supabase
    .from("website_video_testimonials")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "ALL") {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch video testimonials: ${error.message}`);

  let list = ((data || []) as Record<string, unknown>[]).map(mapVideoRow);
  if (filters?.search && filters.search.trim() !== "") {
    const q = filters.search.toLowerCase().trim();
    list = list.filter(
      (v) =>
        v.videoTitle.toLowerCase().includes(q) ||
        v.customerName.toLowerCase().includes(q) ||
        (v.companyName && v.companyName.toLowerCase().includes(q))
    );
  }

  return list;
}

export async function getVideoTestimonialById(
  id: string
): Promise<VideoTestimonialEntity | null> {
  const supabase = getSupabaseOrThrow();
  const { data, error } = await supabase
    .from("website_video_testimonials")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapVideoRow(data as Record<string, unknown>) : null;
}

export async function createVideoTestimonial(
  data: Omit<VideoTestimonialEntity, "id" | "createdAt" | "updatedAt">
): Promise<VideoTestimonialEntity> {
  const { supabase } = await requireAdminSession();

  const { data: inserted, error } = await supabase
    .from("website_video_testimonials")
    .insert({
      customer_name: data.customerName,
      company_name: data.companyName || null,
      video_title: data.videoTitle,
      description: data.description || null,
      video_url: data.videoUrl,
      thumbnail_url: data.thumbnailUrl || null,
      video_duration_seconds: data.videoDurationSeconds ?? null,
      display_order: data.displayOrder ?? 0,
      status: data.status,
    } as never)
    .select("*")
    .single();

  if (error || !inserted) throw new Error(error?.message || "Failed to create video testimonial.");

  const mapped = mapVideoRow(inserted as Record<string, unknown>);
  await recordAudit({
    action: "CREATE_VIDEO_TESTIMONIAL",
    entityType: "WEBSITE",
    entityId: mapped.id,
    metadata: { videoTitle: mapped.videoTitle },
  });

  return mapped;
}

export async function updateVideoTestimonial(
  id: string,
  data: Partial<Omit<VideoTestimonialEntity, "id" | "createdAt">>
): Promise<VideoTestimonialEntity | null> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (data.customerName !== undefined) patch.customer_name = data.customerName;
  if (data.companyName !== undefined) patch.company_name = data.companyName || null;
  if (data.videoTitle !== undefined) patch.video_title = data.videoTitle;
  if (data.description !== undefined) patch.description = data.description || null;
  if (data.videoUrl !== undefined) patch.video_url = data.videoUrl;
  if (data.thumbnailUrl !== undefined) patch.thumbnail_url = data.thumbnailUrl || null;
  if (data.videoDurationSeconds !== undefined) {
    patch.video_duration_seconds = data.videoDurationSeconds;
  }
  if (data.displayOrder !== undefined) patch.display_order = data.displayOrder;
  if (data.status !== undefined) patch.status = data.status;

  const { data: updated, error } = await supabase
    .from("website_video_testimonials")
    .update(patch as never)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!updated) return null;

  await recordAudit({
    action: "UPDATE_VIDEO_TESTIMONIAL",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { changes: Object.keys(data) },
  });

  return mapVideoRow(updated as Record<string, unknown>);
}

export async function deleteVideoTestimonial(id: string): Promise<boolean> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("website_video_testimonials")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error.message);
  await recordAudit({ action: "DELETE_VIDEO_TESTIMONIAL", entityType: "WEBSITE", entityId: id });
  return true;
}

// ==============================================================================
// 3. PUBLIC WEBSITE SETTINGS REPOSITORY
// ==============================================================================

export async function getWebsitePublicSettings(): Promise<WebsitePublicSettingsEntity> {
  const supabase = getSupabaseOrThrow();
  const { data, error } = await supabase
    .from("website_public_settings")
    .select("*")
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch public settings: ${error.message}`);
  if (!data) throw new Error("Website public settings row not found.");
  return mapSettingsRow(data as Record<string, unknown>);
}

export async function updateWebsitePublicSettings(
  data: Partial<Omit<WebsitePublicSettingsEntity, "id" | "createdAt">>
): Promise<WebsitePublicSettingsEntity> {
  const { supabase } = await requireAdminSession();

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (data.whatsappNumber !== undefined) patch.whatsapp_number = data.whatsappNumber;
  if (data.whatsappCountryCode !== undefined) patch.whatsapp_country_code = data.whatsappCountryCode;
  if (data.officialContactEmail !== undefined) {
    patch.official_contact_email = data.officialContactEmail;
  }
  if (data.officialPhone !== undefined) patch.official_phone = data.officialPhone;
  if (data.socialLinks !== undefined) patch.social_links = data.socialLinks;
  if (data.careersJobFormUrl !== undefined) patch.careers_job_form_url = data.careersJobFormUrl;
  if (data.careersInternshipFormUrl !== undefined) {
    patch.careers_internship_form_url = data.careersInternshipFormUrl;
  }
  if (data.consultationBookingUrl !== undefined) {
    patch.consultation_booking_url = data.consultationBookingUrl;
  }
  if (data.reviewsSectionVisible !== undefined) {
    patch.reviews_section_visible = data.reviewsSectionVisible;
  }
  if (data.reviewImageUrl !== undefined) patch.review_image_url = data.reviewImageUrl || null;
  if (data.reviewImagePath !== undefined) patch.review_image_path = data.reviewImagePath || null;
  if (data.reviewImageAlt !== undefined) patch.review_image_alt = data.reviewImageAlt;
  if (data.reviewImageWidth !== undefined) patch.review_image_width = data.reviewImageWidth;
  if (data.reviewImageHeight !== undefined) patch.review_image_height = data.reviewImageHeight;
  if (data.googleReviewWriteUrl !== undefined) patch.google_review_write_url = data.googleReviewWriteUrl || null;
  if (data.googleReviewsViewUrl !== undefined) patch.google_reviews_view_url = data.googleReviewsViewUrl || null;
  if (data.testimonialsSectionVisible !== undefined) {
    patch.testimonials_section_visible = data.testimonialsSectionVisible;
  }
  if (data.instagramReelsSectionVisible !== undefined) {
    patch.instagram_reels_section_visible = data.instagramReelsSectionVisible;
  }

  const { data: updated, error } = await supabase
    .from("website_public_settings")
    .update(patch as never)
    .neq("id", "ffffffff-ffff-ffff-ffff-ffffffffffff")
    .select("*")
    .limit(1)
    .single();

  if (error || !updated) throw new Error(error?.message || "Failed to update settings.");

  await recordAudit({
    action: "UPDATE_WEBSITE_PUBLIC_SETTINGS",
    entityType: "WEBSITE",
    metadata: { updatedFields: Object.keys(data) },
  });

  return mapSettingsRow(updated as Record<string, unknown>);
}

export async function getPublicPublishedReviews(): Promise<WebsiteReviewEntity[]> {
  return getWebsiteReviews({ status: "PUBLISHED" });
}

export async function getPublicPublishedVideoTestimonials(): Promise<VideoTestimonialEntity[]> {
  return getVideoTestimonials({ status: "PUBLISHED" });
}
