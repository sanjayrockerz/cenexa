import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import { createAdminClient } from "@/lib/supabase/admin";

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
