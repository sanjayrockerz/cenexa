import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";

const MAX_BYTES = 10 * 1024 * 1024;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 5) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Too many submissions. Please try again in a minute." }, { status: 429 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Application backend unavailable." }, { status: 500 });
  }

  let uploadedPath: string | null = null;
  try {
    const formData = await request.formData();
    const fullName = String(formData.get("fullName") || "").trim();
    const roleApplied = String(formData.get("roleApplied") || "").trim();
    const college = String(formData.get("college") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const portfolioUrl = String(formData.get("portfolioUrl") || "").trim();
    const resume = formData.get("resume");

    if (fullName.length < 2 || roleApplied.length < 2 || college.length < 2 || phone.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || formData.get("consent") !== "true") {
      return NextResponse.json(
        { error: "Full name, role applied, valid phone, and email are required." },
        { status: 400 }
      );
    }

    if (!(resume instanceof File)) {
      return NextResponse.json({ error: "A PDF resume file is required." }, { status: 400 });
    }

    const validated = await validateUploadedFileBytes(resume, ["application/pdf"], MAX_BYTES);
    const objectPath = buildUniqueObjectPath("public-applications", validated.safeFilename);

    const { error: upErr } = await adminDb.storage
      .from("internship-resumes")
      .upload(objectPath, validated.bytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }
    uploadedPath = objectPath;

    const code = `APP-${Date.now().toString().slice(-6)}`;
    const { data: appRow, error: appErr } = await adminDb
      .from("internship_applications")
      .insert({
        application_code: code,
        full_name: fullName,
        role_applied: roleApplied,
        college: college || null,
        phone,
        email,
        applied_date: new Date().toISOString().split("T")[0],
        status: "NEW",
        rating: "0.0",
        portfolio_url: portfolioUrl || null,
        resume_path: objectPath,
      } as never)
      .select("id, application_code")
      .single();

    if (appErr || !appRow) {
      await adminDb.storage.from("internship-resumes").remove([objectPath]);
      return NextResponse.json(
        { error: appErr?.message || "Failed to save internship application." },
        { status: 500 }
      );
    }

    const row = appRow as { id: string; application_code: string };

    await adminDb.from("private_attachments").insert({
      storage_bucket: "internship-resumes",
      object_path: objectPath,
      target_module: "INTERNSHIP",
      record_id: row.id,
      original_filename: validated.originalFilename,
      mime_type: validated.mimeType,
      size_bytes: validated.sizeBytes,
      status: "BOUND",
      bound_at: new Date().toISOString(),
    } as never);

    await adminDb.from("audit_logs").insert({
      action: "PUBLIC_INTERNSHIP_APPLICATION",
      entity_type: "RECRUITMENT",
      entity_id: row.id,
      metadata: { applicationCode: row.application_code, roleApplied, resumePath: objectPath },
    } as never);

    return NextResponse.json({
      success: true,
      applicationCode: row.application_code,
    });
  } catch (err: unknown) {
    if (uploadedPath) {
      await adminDb.storage.from("internship-resumes").remove([uploadedPath]);
    }
    const message = err instanceof Error ? err.message : "Failed to submit internship application";
    const status = message.includes("Unsupported") || message.includes("size") || message.includes("signature") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
