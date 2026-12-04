import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { requireMfaStepUpIfEnrolled } from "@/lib/auth/mfa";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const ALLOWED_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
const MAX_BYTES = 15 * 1024 * 1024;
const VALID_MODULES = new Set(["CUSTOMER", "WORKER", "EXPENSE", "LEAD", "BILLING"]);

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
    const definitionId = String(formData.get("definitionId") || "").trim();
    const targetModule = String(formData.get("targetModule") || "").trim();
    const recordIdRaw = String(formData.get("recordId") || "").trim();

    if (!definitionId || !VALID_MODULES.has(targetModule)) {
      return NextResponse.json({ error: "Valid definitionId and targetModule are required." }, { status: 400 });
    }
    if (targetModule === "WORKER") {
      const mfa = await requireMfaStepUpIfEnrolled();
      if (!mfa.allowed) {
        return NextResponse.json(
          { error: mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED" },
          { status: 403 }
        );
      }
    }

    const { data: def, error: defErr } = await adminDb
      .from("custom_field_definitions")
      .select("id, target_module, field_type, is_active")
      .eq("id", definitionId)
      .maybeSingle();

    if (defErr || !def) {
      return NextResponse.json({ error: "Custom field definition not found." }, { status: 404 });
    }
    const defRow = def as { id: string; target_module: string; field_type: string; is_active: boolean };
    if (defRow.target_module !== targetModule || defRow.field_type !== "FILE" || !defRow.is_active) {
      return NextResponse.json(
        { error: "Custom field definition is not an active FILE field for this module." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(file, ALLOWED_MIMES, MAX_BYTES);
    const objectPath = buildUniqueObjectPath(targetModule.toLowerCase(), validated.safeFilename);

    const { error: uploadErr } = await adminDb.storage
      .from("custom-field-attachments")
      .upload(objectPath, validated.bytes, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: att, error: attErr } = await adminDb
      .from("private_attachments")
      .insert({
        storage_bucket: "custom-field-attachments",
        object_path: objectPath,
        target_module: targetModule,
        field_definition_id: definitionId,
        record_id: recordIdRaw || null,
        original_filename: validated.originalFilename,
        mime_type: validated.mimeType,
        size_bytes: validated.sizeBytes,
        status: recordIdRaw ? "BOUND" : "PENDING",
        uploaded_by: auth.actorId || null,
        bound_at: recordIdRaw ? new Date().toISOString() : null,
      } as never)
      .select("id")
      .single();

    if (attErr || !att) {
      await adminDb.storage.from("custom-field-attachments").remove([objectPath]);
      return NextResponse.json(
        { error: attErr?.message || "Failed to record attachment metadata." },
        { status: 500 }
      );
    }

    const attachmentId = String((att as { id: string }).id);
    await adminDb.from("audit_logs").insert({
      actor_id: auth.actorId,
      actor_email: auth.actorEmail,
      action: "UPLOAD_CUSTOM_FIELD_FILE",
      entity_type: targetModule,
      entity_id: recordIdRaw || attachmentId,
      metadata: {
        attachmentId,
        definitionId,
        originalFilename: validated.originalFilename,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
      },
    } as never);

    return NextResponse.json({
      success: true,
      attachmentId,
      objectPath,
      originalFilename: validated.originalFilename,
      valueToken: `att:${attachmentId}|${validated.originalFilename}`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to upload attachment";
    const status = message.includes("Unsupported") || message.includes("size") || message.includes("signature") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawId = request.nextUrl.searchParams.get("attachmentId")?.trim() || "";
  const rawToken = request.nextUrl.searchParams.get("token")?.trim() || "";
  const targetModule = request.nextUrl.searchParams.get("targetModule")?.trim() || "";
  const recordId = request.nextUrl.searchParams.get("recordId")?.trim() || "";

  let attachmentId = rawId;
  if (!attachmentId && rawToken.startsWith("att:")) {
    attachmentId = rawToken.slice(4).split("|")[0].trim();
  }

  if (!attachmentId) {
    return NextResponse.json({ error: "Valid attachmentId is required." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
  }

  const { data: att, error: attErr } = await adminDb
    .from("private_attachments")
    .select("*")
    .eq("id", attachmentId)
    .maybeSingle();

  if (attErr || !att) {
    return NextResponse.json({ error: "Attachment record not found." }, { status: 404 });
  }

  const row = att as {
    storage_bucket: string;
    object_path: string;
    target_module: string;
    record_id: string | null;
    original_filename: string;
    mime_type: string;
  };

  if (targetModule && row.target_module !== targetModule) {
    return NextResponse.json({ error: "Attachment does not belong to this module." }, { status: 403 });
  }
  if (row.target_module === "WORKER") {
    const mfa = await requireMfaStepUpIfEnrolled();
    if (!mfa.allowed) {
      return NextResponse.json(
        { error: mfa.requiresEnrollment ? "MFA_ENROLLMENT_REQUIRED" : "MFA_STEP_UP_REQUIRED" },
        { status: 403 }
      );
    }
  }
  if (recordId && row.record_id && row.record_id !== recordId) {
    return NextResponse.json({ error: "Attachment does not belong to this record." }, { status: 403 });
  }

  const { data: signed, error: signErr } = await adminDb.storage
    .from(row.storage_bucket)
    .createSignedUrl(row.object_path, 300);

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json({ error: signErr?.message || "Attachment object missing." }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    signedUrl: signed.signedUrl,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
  });
}
