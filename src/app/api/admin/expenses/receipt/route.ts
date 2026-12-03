import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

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

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Only PDF, JPEG, and PNG receipts are permitted." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Receipt size must be between 1 byte and 15 MB." },
        { status: 400 }
      );
    }

    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
    const objectPath = `${new Date().toISOString().slice(0, 7)}/${Date.now()}-${safeName || `receipt.${ext}`}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await adminDb.storage
      .from("expense-receipts")
      .upload(objectPath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    await adminDb.from("audit_logs").insert({
      actor_id: auth.actorId,
      actor_email: auth.actorEmail,
      action: "UPLOAD_EXPENSE_RECEIPT",
      entity_type: "EXPENSE",
      entity_id: objectPath,
      metadata: { sizeBytes: file.size, mimeType: file.type },
    } as never);

    return NextResponse.json({ success: true, path: objectPath });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload receipt" },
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
    return NextResponse.json({ error: "Invalid receipt path." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  if (!adminDb) {
    return NextResponse.json({ error: "Storage backend unavailable" }, { status: 500 });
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
