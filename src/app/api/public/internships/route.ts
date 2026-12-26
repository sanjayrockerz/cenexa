import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildUniqueObjectPath, validateUploadedFileBytes } from "@/lib/storage/file-validation";
import { ACCEPTED_INTERNSHIP_APPLICATION_DOMAINS } from "@/lib/internship-application-domains";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 256 * 1024;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isSubmissionId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function responseFor(row: { application_code: string; role_applied: string; full_name: string; created_at: string }) {
  return NextResponse.json({
    success: true,
    applicationCode: row.application_code,
    roleApplied: row.role_applied,
    fullName: row.full_name,
    createdAt: row.created_at,
  });
}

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
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "The resume upload exceeds the 10 MB limit." }, { status: 413 });
  }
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
    const submissionId = String(formData.get("submissionId") || "").trim();
    const college = String(formData.get("college") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const portfolioUrl = String(formData.get("portfolioUrl") || "").trim();
    const resume = formData.get("resume");

    if (
      !isSubmissionId(submissionId) || fullName.length < 2 || fullName.length > 120 ||
      !ACCEPTED_INTERNSHIP_APPLICATION_DOMAINS.includes(roleApplied as (typeof ACCEPTED_INTERNSHIP_APPLICATION_DOMAINS)[number]) ||
      college.length < 2 || college.length > 160 || !/^\+?[\d\s().-]{7,24}$/.test(phone) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      formData.get("consent") !== "true"
    ) {
      return NextResponse.json(
        { error: "Complete the required fields with a valid contact and approved service or internship domain." },
        { status: 400 }
      );
    }

    const { data: existing } = await adminDb
      .from("internship_applications")
      .select("application_code, role_applied, full_name, created_at")
      .eq("id", submissionId)
      .maybeSingle();
    if (existing) {
      const { data: attachment } = await adminDb
        .from("private_attachments")
        .select("id")
        .eq("record_id", submissionId)
        .eq("target_module", "INTERNSHIP")
        .eq("status", "BOUND")
        .maybeSingle();
      if (!attachment) {
        return NextResponse.json({ error: "We found an earlier attempt but could not verify its private resume link. Please contact cenexasystems@gmail.com so the team can help complete it." }, { status: 409 });
      }
      return responseFor(existing as { application_code: string; role_applied: string; full_name: string; created_at: string });
    }

    if (portfolioUrl) {
      try {
        const portfolio = new URL(portfolioUrl);
        if (portfolio.protocol !== "https:" && portfolio.protocol !== "http:") throw new Error();
      } catch {
        return NextResponse.json({ error: "Enter a valid portfolio or GitHub URL." }, { status: 400 });
      }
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
      console.error("Internship resume upload failed", upErr.message);
      return NextResponse.json({ error: "Resume upload failed. Please try again." }, { status: 500 });
    }
    uploadedPath = objectPath;

    const code = `APP-${new Date().getFullYear()}-${submissionId.replaceAll("-", "").toUpperCase()}`;
    const { data: appRow, error: appErr } = await adminDb
      .from("internship_applications")
      .insert({
        id: submissionId,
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
      .select("id, application_code, role_applied, full_name, created_at")
      .single();

    if (appErr || !appRow) {
      const { data: duplicate } = await adminDb
        .from("internship_applications")
        .select("application_code, role_applied, full_name, created_at")
        .eq("id", submissionId)
        .maybeSingle();
      await adminDb.storage.from("internship-resumes").remove([objectPath]);
      if (duplicate) return responseFor(duplicate as { application_code: string; role_applied: string; full_name: string; created_at: string });
      return NextResponse.json(
        { error: appErr?.message || "Failed to save internship application." },
        { status: 500 }
      );
    }

    const row = appRow as { id: string; application_code: string; role_applied: string; full_name: string; created_at: string };

    const { error: attachmentError } = await adminDb.from("private_attachments").insert({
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

    if (attachmentError) {
      await adminDb.from("internship_applications").delete().eq("id", row.id);
      await adminDb.storage.from("internship-resumes").remove([objectPath]);
      return NextResponse.json({ error: "The application could not be securely linked to its resume. Please try again." }, { status: 500 });
    }

    await adminDb.from("audit_logs").insert({
      action: "PUBLIC_INTERNSHIP_APPLICATION",
      entity_type: "RECRUITMENT",
      entity_id: row.id,
      metadata: { applicationCode: row.application_code, roleApplied, resumePath: objectPath },
    } as never);

    return responseFor(row);
  } catch (err: unknown) {
    if (uploadedPath) {
      await adminDb.storage.from("internship-resumes").remove([uploadedPath]);
    }
    const message = err instanceof Error ? err.message : "Failed to submit internship application";
    if (message.includes("signature")) return NextResponse.json({ error: "The selected file does not contain a valid PDF. Please choose a readable PDF resume." }, { status: 400 });
    if (message.includes("Unsupported")) return NextResponse.json({ error: "Upload your resume as a PDF file." }, { status: 400 });
    if (message.toLowerCase().includes("size")) return NextResponse.json({ error: "The PDF must be between 1 byte and 10 MB." }, { status: 400 });
    return NextResponse.json({ error: "We could not submit your application. Please try again." }, { status: 500 });
  }
}
