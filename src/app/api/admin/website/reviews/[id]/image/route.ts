import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const BUCKET = "website-review-images";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Review storage is unavailable." }, { status: 503 });
  const { id } = await context.params;
  let uploadedPath: string | null = null;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size < 1) throw new Error("Choose an image to upload.");
    const valid = await validateUploadedFileBytes(file, IMAGE_TYPES, MAX_BYTES);
    const image = sharp(valid.bytes, { limitInputPixels: 50_000_000 }).rotate();
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || metadata.width > 12000 || metadata.height > 12000) throw new Error("The image dimensions are invalid.");
    const webp = await image.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ lossless: true, effort: 4 }).toBuffer();
    const { data: current, error: readError } = await db.from("website_reviews").select("id,avatar_url").eq("id", id).maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!current) return NextResponse.json({ error: "Review record not found." }, { status: 404 });
    uploadedPath = buildUniqueObjectPath("reviews/cards", `${id}.webp`);
    const { error: uploadError } = await db.storage.from(BUCKET).upload(uploadedPath, webp, { contentType: "image/webp", upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    const imageUrl = db.storage.from(BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
    const { error: updateError } = await db.from("website_reviews").update({ avatar_url: imageUrl, updated_at: new Date().toISOString() } as never).eq("id", id);
    if (updateError) throw new Error(updateError.message);
    const oldPath = extractReviewObjectPath(current.avatar_url);
    if (oldPath && oldPath !== uploadedPath) {
      try { await db.storage.from(BUCKET).remove([oldPath]); } catch { /* Replacing the artwork remains successful. */ }
    }
    await db.from("audit_logs").insert({ actor_id: auth.actorId, actor_email: auth.actorEmail, action: "UPDATE_WEBSITE_REVIEW_ARTWORK", entity_type: "WEBSITE", entity_id: id, metadata: { contentType: "image/webp", bytes: webp.byteLength } } as never);
    uploadedPath = null;
    return NextResponse.json({ success: true, imageUrl });
  } catch (error) {
    if (uploadedPath) await db.storage.from(BUCKET).remove([uploadedPath]);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not update review artwork." }, { status: 400 });
  }
}

function extractReviewObjectPath(url: string | null): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const index = url.indexOf(marker);
  if (index < 0) return null;
  const path = decodeURIComponent(url.slice(index + marker.length).split("?")[0]);
  return path.startsWith("reviews/cards/") ? path : null;
}
