import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const ALLOWED_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
const MAX_BYTES = 15 * 1024 * 1024;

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
      return NextResponse.json({ error: "Receipt file is required." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(file, ALLOWED_MIMES, MAX_BYTES);
    const objectPath = buildUniqueObjectPath("client-spend", validated.safeFilename);

    const { error: uploadErr } = await adminDb.storage
      .from("expense-receipts")
      .upload(objectPath, validated.bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    await adminDb.from("private_attachments").insert({
      storage_bucket: "expense-receipts",
      object_path: objectPath,
      target_module: "CLIENT_SPEND",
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
      action: "UPLOAD_CLIENT_SPEND_RECEIPT",
      entity_type: "CLIENT_SPEND",
      entity_id: objectPath,
      metadata: {
        originalFilename: validated.originalFilename,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
      },
    } as never);

    return NextResponse.json({
      success: true,
      path: objectPath,
      originalFilename: validated.originalFilename,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to upload client spend receipt";
    const status = message.includes("Unsupported") || message.includes("size") || message.includes("signature") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const objectPath = request.nextUrl.searchParams.get("path")?.trim() || "";
  if (!objectPath || objectPath.includes("..") || objectPath.startsWith("/")) {
    return NextResponse.json({ error: "Invalid receipt path." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  }

  const { data: spendMatch } = await adminDb
    .from("client_spends")
    .select("id")
    .eq("receipt_path", objectPath)
    .maybeSingle();

  const { data: attMatch } = await adminDb
    .from("private_attachments")
    .select("id")
    .eq("object_path", objectPath)
    .eq("target_module", "CLIENT_SPEND")
    .maybeSingle();

  if (!spendMatch && !attMatch) {
    return NextResponse.json({ error: "Receipt reference not found for client spend." }, { status: 404 });
  }

  const { data, error } = await adminDb.storage
    .from("expense-receipts")
    .createSignedUrl(objectPath, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message || "Unable to generate signed receipt URL." },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, signedUrl: data.signedUrl });
}
