import {
  WebsiteReviewEntity,
  VideoTestimonialEntity,
  WebsitePublicSettingsEntity,
  WebsiteContentStatus,
} from "@/types/admin";
import {
  INITIAL_WEBSITE_REVIEWS,
  INITIAL_VIDEO_TESTIMONIALS,
  INITIAL_WEBSITE_SETTINGS,
} from "./master-data-fixtures";
import { recordAudit } from "./audit";
import { getDb, saveDb } from "./db";

// In-memory data stores for client admin & demo execution
const inMemoryReviews: WebsiteReviewEntity[] = [...INITIAL_WEBSITE_REVIEWS];
const inMemoryVideos: VideoTestimonialEntity[] = [...INITIAL_VIDEO_TESTIMONIALS];
let inMemorySettings: WebsitePublicSettingsEntity = { ...INITIAL_WEBSITE_SETTINGS };

// ==============================================================================
// 1. GOOGLE REVIEWS REPOSITORY
// ==============================================================================

export interface ReviewFilters {
  status?: WebsiteContentStatus | "ALL";
  search?: string;
  source?: string;
}

export async function getWebsiteReviews(filters?: ReviewFilters): Promise<WebsiteReviewEntity[]> {
  let list = [...inMemoryReviews];

  if (filters?.status && filters.status !== "ALL") {
    list = list.filter((r) => r.status === filters.status);
  }

  if (filters?.source && filters.source !== "ALL") {
    list = list.filter((r) => r.source === filters.source);
  }

  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (r) =>
        r.customerName.toLowerCase().includes(q) ||
        (r.companyName && r.companyName.toLowerCase().includes(q)) ||
        r.reviewText.toLowerCase().includes(q)
    );
  }

  return list.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getWebsiteReviewById(id: string): Promise<WebsiteReviewEntity | null> {
  const review = inMemoryReviews.find((r) => r.id === id);
  return review || null;
}

export async function createWebsiteReview(
  data: Omit<WebsiteReviewEntity, "id" | "createdAt" | "updatedAt">
): Promise<WebsiteReviewEntity> {
  // Validate rating (1-5)
  const rating = Math.min(5, Math.max(1, Math.round(data.rating || 5)));

  const newReview: WebsiteReviewEntity = {
    id: "rev-" + Math.random().toString(36).substring(2, 9),
    customerName: data.customerName.trim(),
    companyName: data.companyName ? data.companyName.trim() : undefined,
    reviewText: data.reviewText.trim(),
    rating,
    source: data.source || "GOOGLE",
    originalReviewUrl: data.originalReviewUrl ? data.originalReviewUrl.trim() : undefined,
    avatarUrl: data.avatarUrl ? data.avatarUrl.trim() : undefined,
    displayOrder: data.displayOrder ?? inMemoryReviews.length + 1,
    status: data.status || "DRAFT",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  inMemoryReviews.push(newReview);

  await recordAudit({
    action: "CREATE_WEBSITE_REVIEW",
    entityType: "WEBSITE",
    entityId: newReview.id,
    metadata: {
      customerName: newReview.customerName,
      companyName: newReview.companyName,
      status: newReview.status,
      source: newReview.source,
    },
  });

  return newReview;
}

export async function updateWebsiteReview(
  id: string,
  data: Partial<Omit<WebsiteReviewEntity, "id" | "createdAt">>
): Promise<WebsiteReviewEntity | null> {
  const index = inMemoryReviews.findIndex((r) => r.id === id);
  if (index === -1) return null;

  const current = inMemoryReviews[index];
  const updated: WebsiteReviewEntity = {
    ...current,
    ...data,
    rating: data.rating !== undefined ? Math.min(5, Math.max(1, Math.round(data.rating))) : current.rating,
    updatedAt: new Date().toISOString(),
  };

  inMemoryReviews[index] = updated;

  await recordAudit({
    action: "UPDATE_WEBSITE_REVIEW",
    entityType: "WEBSITE",
    entityId: id,
    metadata: {
      previousStatus: current.status,
      newStatus: updated.status,
      changes: Object.keys(data),
    },
  });

  return updated;
}

export async function deleteWebsiteReview(id: string): Promise<boolean> {
  const index = inMemoryReviews.findIndex((r) => r.id === id);
  if (index === -1) return false;

  const deleted = inMemoryReviews.splice(index, 1)[0];

  await recordAudit({
    action: "DELETE_WEBSITE_REVIEW",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { customerName: deleted.customerName },
  });

  return true;
}

// ==============================================================================
// 2. VIDEO TESTIMONIALS REPOSITORY
// ==============================================================================

export interface VideoFilters {
  status?: WebsiteContentStatus | "ALL";
  search?: string;
}

export async function getVideoTestimonials(filters?: VideoFilters): Promise<VideoTestimonialEntity[]> {
  let list = [...inMemoryVideos];

  if (filters?.status && filters.status !== "ALL") {
    list = list.filter((v) => v.status === filters.status);
  }

  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (v) =>
        v.customerName.toLowerCase().includes(q) ||
        (v.companyName && v.companyName.toLowerCase().includes(q)) ||
        v.videoTitle.toLowerCase().includes(q) ||
        (v.description && v.description.toLowerCase().includes(q))
    );
  }

  return list.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getVideoTestimonialById(id: string): Promise<VideoTestimonialEntity | null> {
  const video = inMemoryVideos.find((v) => v.id === id);
  return video || null;
}

export async function createVideoTestimonial(
  data: Omit<VideoTestimonialEntity, "id" | "createdAt" | "updatedAt">
): Promise<VideoTestimonialEntity> {
  const newVideo: VideoTestimonialEntity = {
    id: "vid-" + Math.random().toString(36).substring(2, 9),
    customerName: data.customerName.trim(),
    companyName: data.companyName ? data.companyName.trim() : undefined,
    videoTitle: data.videoTitle.trim(),
    description: data.description ? data.description.trim() : undefined,
    videoUrl: data.videoUrl.trim(),
    thumbnailUrl: data.thumbnailUrl ? data.thumbnailUrl.trim() : undefined,
    videoDurationSeconds: data.videoDurationSeconds,
    displayOrder: data.displayOrder ?? inMemoryVideos.length + 1,
    status: data.status || "DRAFT",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  inMemoryVideos.push(newVideo);

  await recordAudit({
    action: "CREATE_VIDEO_TESTIMONIAL",
    entityType: "WEBSITE",
    entityId: newVideo.id,
    metadata: {
      customerName: newVideo.customerName,
      videoTitle: newVideo.videoTitle,
      status: newVideo.status,
    },
  });

  return newVideo;
}

export async function updateVideoTestimonial(
  id: string,
  data: Partial<Omit<VideoTestimonialEntity, "id" | "createdAt">>
): Promise<VideoTestimonialEntity | null> {
  const index = inMemoryVideos.findIndex((v) => v.id === id);
  if (index === -1) return null;

  const current = inMemoryVideos[index];
  const updated: VideoTestimonialEntity = {
    ...current,
    ...data,
    updatedAt: new Date().toISOString(),
  };

  inMemoryVideos[index] = updated;

  await recordAudit({
    action: "UPDATE_VIDEO_TESTIMONIAL",
    entityType: "WEBSITE",
    entityId: id,
    metadata: {
      previousStatus: current.status,
      newStatus: updated.status,
      changes: Object.keys(data),
    },
  });

  return updated;
}

export async function deleteVideoTestimonial(id: string): Promise<boolean> {
  const index = inMemoryVideos.findIndex((v) => v.id === id);
  if (index === -1) return false;

  const deleted = inMemoryVideos.splice(index, 1)[0];

  await recordAudit({
    action: "DELETE_VIDEO_TESTIMONIAL",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { videoTitle: deleted.videoTitle, customerName: deleted.customerName },
  });

  return true;
}

// ==============================================================================
// 3. PUBLIC WEBSITE SETTINGS REPOSITORY
// ==============================================================================

export async function getWebsitePublicSettings(): Promise<WebsitePublicSettingsEntity> {
  try {
    const db = getDb();
    if ((db as any).website_settings) {
      return { ...inMemorySettings, ...(db as any).website_settings };
    }
  } catch {}
  return { ...inMemorySettings };
}

export async function updateWebsitePublicSettings(
  data: Partial<Omit<WebsitePublicSettingsEntity, "id" | "createdAt">>
): Promise<WebsitePublicSettingsEntity> {
  inMemorySettings = {
    ...inMemorySettings,
    ...data,
    socialLinks: {
      ...inMemorySettings.socialLinks,
      ...(data.socialLinks || {}),
    },
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = getDb();
    (db as any).website_settings = inMemorySettings;
    saveDb(db);
  } catch {}

  await recordAudit({
    action: "UPDATE_WEBSITE_PUBLIC_SETTINGS",
    entityType: "WEBSITE",
    entityId: inMemorySettings.id,
    metadata: { updatedFields: Object.keys(data) },
  });

  return { ...inMemorySettings };
}

/**
 * Builds the canonical client WhatsApp click-to-chat URL using configured number and country code.
 * Strips formatting, non-digits, and builds: https://wa.me/<countryCode><number>?text=<encodedMessage>
 */
export function buildWhatsAppLink(
  customMessage: string = "Hi Cenexa Systems, I would like to inquire about your services."
): string {
  const cc = inMemorySettings.whatsappCountryCode.replace(/\D/g, "") || "91";
  const num = inMemorySettings.whatsappNumber.replace(/\D/g, "") || "9994981576";
  const fullPhone = `${cc}${num}`;
  const encodedText = encodeURIComponent(customMessage);
  return `https://wa.me/${fullPhone}?text=${encodedText}`;
}

// ==============================================================================
// 4. PUBLIC-SAFE DATA ACCESSORS (Only PUBLISHED items)
// ==============================================================================

export async function getPublicPublishedReviews(): Promise<WebsiteReviewEntity[]> {
  // Only return reviews that are explicitly PUBLISHED
  return inMemoryReviews
    .filter((r) => r.status === "PUBLISHED")
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getPublicPublishedVideoTestimonials(): Promise<VideoTestimonialEntity[]> {
  // Only return videos that are explicitly PUBLISHED
  return inMemoryVideos
    .filter((v) => v.status === "PUBLISHED")
    .sort((a, b) => a.displayOrder - b.displayOrder);
}
