import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const DEFAULT_SETTINGS_ID = "00000000-0000-0000-0000-000000000001";
const ALLOWED_MIMES = ["image/png", "image/jpeg"] as const;
const MAX_BYTES = 5 * 1024 * 1024;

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
      return NextResponse.json({ error: "PNG or JPEG logo file is required." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(file, ALLOWED_MIMES, MAX_BYTES);
    const objectPath = buildUniqueObjectPath("branding", validated.safeFilename);

    const { error: upErr } = await adminDb.storage
      .from("custom-field-attachments")
      .upload(objectPath, validated.bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }

    await adminDb.from("private_attachments").insert({
      storage_bucket: "custom-field-attachments",
      object_path: objectPath,
      target_module: "BRANDING",
      record_id: DEFAULT_SETTINGS_ID,
      original_filename: validated.originalFilename,
      mime_type: validated.mimeType,
      size_bytes: validated.sizeBytes,
      status: "BOUND",
      uploaded_by: auth.actorId || null,
      bound_at: new Date().toISOString(),
    } as never);

    await adminDb
      .from("agency_settings")
      .update({ logo_path: objectPath, updated_at: new Date().toISOString() } as never)
      .eq("id", DEFAULT_SETTINGS_ID);

    await adminDb.from("audit_logs").insert({
      actor_id: auth.actorId,
      actor_email: auth.actorEmail,
      action: "UPLOAD_COMPANY_LOGO",
      entity_type: "SETTINGS",
      entity_id: DEFAULT_SETTINGS_ID,
      metadata: { objectPath, originalFilename: validated.originalFilename },
    } as never);

    return NextResponse.json({ success: true, logoPath: objectPath });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to upload logo";
    const status = message.includes("Unsupported") || message.includes("size") || message.includes("signature") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  }

  const { data: settings } = await adminDb
    .from("agency_settings")
    .select("logo_path")
    .eq("id", DEFAULT_SETTINGS_ID)
    .maybeSingle();

  const logoPath = (settings as { logo_path?: string | null } | null)?.logo_path;
  if (!logoPath) {
    return NextResponse.json({ success: true, signedUrl: null });
  }

  const { data: signed } = await adminDb.storage
    .from("custom-field-attachments")
    .createSignedUrl(logoPath, 300);

  return NextResponse.json({ success: true, signedUrl: signed?.signedUrl || null, logoPath });
}
