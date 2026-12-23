import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const MAX_BYTES = 15 * 1024 * 1024;
const MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const adminDb = createAdminClient();
  if (!adminDb) return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });

  const { data: attachment, error } = await adminDb
    .from("private_attachments")
    .select("id, object_path, original_filename, mime_type")
    .eq("target_module", "PROJECT")
    .eq("record_id", id)
    .eq("status", "BOUND")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to load project agreement." }, { status: 500 });
  if (!attachment) return NextResponse.json({ agreement: null });

  const row = attachment as { id: string; object_path: string; original_filename: string; mime_type: string };
  const { data, error: signError } = await adminDb.storage
    .from("custom-field-attachments")
    .createSignedUrl(row.object_path, 300);
  if (signError || !data?.signedUrl) return NextResponse.json({ error: "Agreement file is unavailable." }, { status: 404 });
  return NextResponse.json({ agreement: { id: row.id, filename: row.original_filename, mimeType: row.mime_type, url: data.signedUrl } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const adminDb = createAdminClient();
  if (!adminDb) return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });

  try {
    const { data: project, error: projectError } = await adminDb.from("projects").select("id").eq("id", id).maybeSingle();
    if (projectError || !project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an agreement file." }, { status: 400 });
    const validated = await validateUploadedFileBytes(file, MIME_TYPES, MAX_BYTES);
    const objectPath = buildUniqueObjectPath("project", validated.safeFilename);
    const { error: uploadError } = await adminDb.storage.from("custom-field-attachments").upload(objectPath, validated.bytes, {
      contentType: validated.mimeType,
      upsert: false,
    });
    if (uploadError) return NextResponse.json({ error: "Agreement upload failed." }, { status: 500 });

    const { data: attachment, error: insertError } = await adminDb.from("private_attachments").insert({
      storage_bucket: "custom-field-attachments",
      object_path: objectPath,
      target_module: "PROJECT",
      record_id: id,
      original_filename: validated.originalFilename,
      mime_type: validated.mimeType,
      size_bytes: validated.sizeBytes,
      status: "BOUND",
      uploaded_by: auth.actorId || null,
      bound_at: new Date().toISOString(),
    } as never).select("id").single();
    if (insertError || !attachment) {
      await adminDb.storage.from("custom-field-attachments").remove([objectPath]);
      return NextResponse.json({ error: "Agreement metadata could not be saved." }, { status: 500 });
    }

    await adminDb.from("private_attachments")
      .update({ status: "REPLACED" })
      .eq("target_module", "PROJECT")
      .eq("record_id", id)
      .eq("status", "BOUND")
      .neq("id", String((attachment as { id: string }).id));
    await adminDb.from("audit_logs").insert({
      actor_id: auth.actorId,
      actor_email: auth.actorEmail,
      action: "UPLOAD_PROJECT_AGREEMENT",
      entity_type: "PROJECT",
      entity_id: id,
      metadata: { attachmentId: String((attachment as { id: string }).id), filename: validated.originalFilename, sizeBytes: validated.sizeBytes },
    } as never);
    return NextResponse.json({ success: true, filename: validated.originalFilename });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Agreement upload failed.";
    const status = /Unsupported|size|signature/i.test(message) ? 400 : 500;
    return NextResponse.json({ error: status === 400 ? message : "Agreement upload failed." }, { status });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const adminDb = createAdminClient();
  if (!adminDb) return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  const { data, error } = await adminDb.from("private_attachments")
    .update({ status: "REPLACED" })
    .eq("target_module", "PROJECT")
    .eq("record_id", id)
    .eq("status", "BOUND")
    .select("id");
  if (error) return NextResponse.json({ error: "Agreement could not be removed." }, { status: 500 });
  await adminDb.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_email: auth.actorEmail,
    action: "UNLINK_PROJECT_AGREEMENT",
    entity_type: "PROJECT",
    entity_id: id,
    metadata: { attachmentIds: (data || []).map((row) => String((row as { id: string }).id)) },
  } as never);
  return NextResponse.json({ success: true });
}
