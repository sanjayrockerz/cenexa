import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No video file provided" },
        { status: 400 }
      );
    }

    // Supported video mime types
    const validTypes = ["video/mp4", "video/webm", "video/quicktime"];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file format. Please upload an MP4, WebM, or QuickTime (.mov) video.",
        },
        { status: 400 }
      );
    }

    // 100MB max limit
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "File exceeds 100MB limit." },
        { status: 400 }
      );
    }

    const fileExt = file.name.split(".").pop() || "mp4";
    const fileName = `testimonial-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

    // 1. If Supabase configured, upload to storage bucket
    if (isSupabaseAdminConfigured()) {
      try {
        const supabase = createAdminClient();
        if (supabase) {
          const buffer = Buffer.from(await file.arrayBuffer());
          const { data, error } = await supabase.storage
            .from("testimonials")
            .upload(fileName, buffer, {
              contentType: file.type,
              upsert: true,
            });

          if (!error && data) {
            const { data: publicData } = supabase.storage
              .from("testimonials")
              .getPublicUrl(fileName);

            return NextResponse.json({
              success: true,
              videoUrl: publicData.publicUrl,
              fileName,
              sizeBytes: file.size,
              storageType: "SUPABASE_STORAGE",
            });
          }
          return NextResponse.json(
            {
              success: false,
              error: error?.message || "Failed to upload video to Supabase Storage.",
            },
            { status: 500 }
          );
        }
      } catch (uploadErr) {
        console.error("Supabase video storage upload error:", uploadErr);
        return NextResponse.json(
          {
            success: false,
            error: uploadErr instanceof Error ? uploadErr.message : "Storage upload failed.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: "Supabase Storage is not configured for video uploads.",
      },
      { status: 503 }
    );
  } catch (error) {
    console.error("Video upload error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error while uploading video" },
      { status: 500 }
    );
  }
}
