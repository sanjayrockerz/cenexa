import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateUploadedFileBytes } from "@/lib/storage/file-validation";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No image file provided." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(file, ALLOWED_TYPES, MAX_BYTES);
    const ext = validated.mimeType === "image/png" ? "png" : validated.mimeType === "image/webp" ? "webp" : "jpg";
    const objectPath = `reels/thumb-${crypto.randomUUID()}.${ext}`;

    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json({ success: false, error: "Storage backend unavailable." }, { status: 500 });
    }

    const { error } = await supabase.storage
      .from("testimonials")
      .upload(objectPath, validated.bytes, {
        contentType: validated.mimeType,
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const { data: publicData } = supabase.storage.from("testimonials").getPublicUrl(objectPath);
    return NextResponse.json({ success: true, thumbnailUrl: publicData.publicUrl, path: objectPath });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to upload thumbnail." },
      { status: 400 }
    );
  }
}
