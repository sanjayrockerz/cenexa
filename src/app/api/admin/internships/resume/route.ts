import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB (matches internship-resumes bucket)

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Resume PDF file is required." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(file, ["application/pdf"], MAX_BYTES);
    const objectPath = buildUniqueObjectPath("admin-uploads", validated.safeFilename);

    const { error: uploadErr } = await adminDb.storage
      .from("internship-resumes")
      .upload(objectPath, validated.bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    await adminDb.from("private_attachments").insert({
      storage_bucket: "internship-resumes",
      object_path: objectPath,
      target_module: "INTERNSHIP",
      original_filename: validated.originalFilename,
      mime_type: validated.mimeType,
      size_bytes: validated.sizeBytes,
      status: "BOUND",
      uploaded_by: auth.actorId || null,
      bound_at: new Date().toISOString(),
    } as never);

    await adminDb.from("audit_logs").insert({
      actor_id: auth.actorId,
      actor_email: auth.actorEmail,
      action: "UPLOAD_INTERNSHIP_RESUME",
      entity_type: "RECRUITMENT",
      entity_id: objectPath,
      metadata: { sizeBytes: validated.sizeBytes, mimeType: validated.mimeType },
    } as never);

    return NextResponse.json({ success: true, path: objectPath });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload resume" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const objectPath = request.nextUrl.searchParams.get("path")?.trim() || "";
  if (!objectPath || objectPath.includes("..") || objectPath.startsWith("/")) {
    return NextResponse.json({ error: "Invalid resume path." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  }

  const { data: appMatch } = await adminDb
    .from("internship_applications")
    .select("id")
    .eq("resume_path", objectPath)
    .maybeSingle();

  const { data: attMatch } = await adminDb
    .from("private_attachments")
    .select("id")
    .eq("object_path", objectPath)
    .eq("target_module", "INTERNSHIP")
    .maybeSingle();

  if (!appMatch && !attMatch) {
    return NextResponse.json({ error: "Resume reference not found." }, { status: 404 });
  }

  const { data, error } = await adminDb.storage
    .from("internship-resumes")
    .createSignedUrl(objectPath, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message || "Unable to generate signed resume URL." },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, signedUrl: data.signedUrl });
}
