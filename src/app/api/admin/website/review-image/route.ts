import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";
import sharp from "sharp";

const BUCKET = "website-review-images";
const SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const MIMES = ["image/png", "image/jpeg", "image/webp"] as const;
const MAX_BYTES = 8 * 1024 * 1024;

function cleanGoogleUrl(value: FormDataEntryValue | null, direct: boolean) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("Google review links must use HTTPS.");
  const host = url.hostname.toLowerCase();
  if (!["google.com", "www.google.com", "maps.google.com", "search.google.com", "g.page", "share.google"].includes(host)) throw new Error("Enter an official Google review link.");
  if (direct && host !== "share.google" && !((host === "g.page" && url.pathname.endsWith("/review")) || (host === "search.google.com" && url.pathname === "/local/writereview" && url.searchParams.has("placeid")) || (host.endsWith("google.com") && url.pathname.startsWith("/maps/place/") && url.searchParams.has("review")) || (host.endsWith("google.com") && url.pathname.startsWith("/maps/reviews")))) throw new Error("Enter the supplied Google review link or an official direct review URL.");
  return url.toString();
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Backend unavailable" }, { status: 500 });
  const { data, error } = await db.from("website_public_settings").select("review_image_url,review_image_path,review_image_alt,google_review_write_url,google_reviews_view_url,reviews_section_visible").eq("id", SETTINGS_ID).single();
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Backend unavailable" }, { status: 500 });
  let uploadedPath: string | null = null;
  try {
    const form = await request.formData();
    const writeUrl = cleanGoogleUrl(form.get("writeUrl"), true);
    const viewUrl = cleanGoogleUrl(form.get("viewUrl"), false);
    const alt = String(form.get("alt") || "").trim();
    if (!alt || alt.length > 300) throw new Error("Enter image alternative text (up to 300 characters).");
    const { data: current, error: readError } = await db.from("website_public_settings").select("review_image_path").eq("id", SETTINGS_ID).single();
    if (readError) throw new Error(readError.message);
    const file = form.get("file");
    const patch: Record<string, unknown> = { review_image_alt: alt, google_review_write_url: writeUrl, google_reviews_view_url: viewUrl, reviews_section_visible: form.get("published") === "true", updated_at: new Date().toISOString() };
    if (file instanceof File && file.size > 0) {
      const valid = await validateUploadedFileBytes(file, MIMES, MAX_BYTES);
      const dimensions = await sharp(valid.bytes).metadata();
      if (!dimensions.width || !dimensions.height || dimensions.width > 12000 || dimensions.height > 12000) throw new Error("Image dimensions are invalid or too large.");
      uploadedPath = buildUniqueObjectPath("reviews", valid.safeFilename);
      const { error: uploadError } = await db.storage.from(BUCKET).upload(uploadedPath, valid.bytes, { contentType: valid.mimeType, upsert: false });
      if (uploadError) throw new Error(uploadError.message);
      patch.review_image_path = uploadedPath;
      patch.review_image_url = db.storage.from(BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      patch.review_image_width = dimensions.width;
      patch.review_image_height = dimensions.height;
    }
    const { error: updateError } = await db.from("website_public_settings").update(patch as never).eq("id", SETTINGS_ID);
    if (updateError) throw new Error(updateError.message);
    const publishedPath = uploadedPath;
    uploadedPath = null;
    await db.from("audit_logs").insert({ actor_id: auth.actorId, actor_email: auth.actorEmail, action: "PUBLISH_REVIEW_IMAGE_CONTENT", entity_type: "WEBSITE", entity_id: SETTINGS_ID, metadata: { imageReplaced: Boolean(publishedPath), published: patch.reviews_section_visible } } as never);
    const previous = (current as { review_image_path?: string | null } | null)?.review_image_path;
    if (publishedPath && previous && previous !== publishedPath && previous.startsWith("reviews/")) {
      try { await db.storage.from(BUCKET).remove([previous]); } catch { /* The published replacement remains valid. */ }
    }
    return NextResponse.json({ success: true, imageUrl: patch.review_image_url });
  } catch (error) {
    if (uploadedPath) await db.storage.from(BUCKET).remove([uploadedPath]);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save review image" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Backend unavailable" }, { status: 500 });
  const { data } = await db.from("website_public_settings").select("review_image_path").eq("id", SETTINGS_ID).single();
  const { error } = await db.from("website_public_settings").update({ review_image_url: null, review_image_path: null, reviews_section_visible: false, updated_at: new Date().toISOString() } as never).eq("id", SETTINGS_ID);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await db.from("audit_logs").insert({ actor_id: auth.actorId, actor_email: auth.actorEmail, action: "REMOVE_REVIEW_IMAGE_CONTENT", entity_type: "WEBSITE", entity_id: SETTINGS_ID } as never);
  const previous = (data as { review_image_path?: string | null } | null)?.review_image_path;
  if (previous?.startsWith("reviews/")) {
    try { await db.storage.from(BUCKET).remove([previous]); } catch { /* The content record is already unpublished. */ }
  }
  return NextResponse.json({ success: true });
}
