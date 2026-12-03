import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import {
  getInstagramReelsStore,
  createInstagramReel,
  updateInstagramReel,
  reorderInstagramReels,
  deleteInstagramReel,
  setInstagramReelsSectionVisible,
} from "@/lib/data/reels";
import type { WebsiteContentStatus } from "@/types/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await getInstagramReelsStore();
  return NextResponse.json(store, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const created = await createInstagramReel({
      reelUrl: String(body.reelUrl || ""),
      title: body.title ? String(body.title) : undefined,
      displayOrder:
        typeof body.displayOrder === "number" ? body.displayOrder : undefined,
      enabled: typeof body.enabled === "boolean" ? body.enabled : true,
    });
    const store = await getInstagramReelsStore();
    return NextResponse.json({ reel: created, store }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid request payload";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    // 1. Toggle entire section visibility
    if (typeof body.sectionVisible === "boolean") {
      const store = await setInstagramReelsSectionVisible(body.sectionVisible);
      return NextResponse.json({ store });
    }

    // 2. Reorder reels
    if (Array.isArray(body.orderedIds)) {
      await reorderInstagramReels(body.orderedIds.map(String));
      const store = await getInstagramReelsStore();
      return NextResponse.json({ store });
    }

    // 3. Update individual reel
    if (!body.id) {
      return NextResponse.json({ error: "Missing reel id" }, { status: 400 });
    }

    const updated = await updateInstagramReel(String(body.id), {
      reelUrl: body.reelUrl !== undefined ? String(body.reelUrl) : undefined,
      title: body.title !== undefined ? String(body.title) : undefined,
      displayOrder:
        typeof body.displayOrder === "number" ? body.displayOrder : undefined,
      enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
      status: body.status as WebsiteContentStatus | undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Reel not found" }, { status: 404 });
    }

    const store = await getInstagramReelsStore();
    return NextResponse.json({ reel: updated, store });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update reel";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminApiRequest(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id parameter" }, { status: 400 });
  }

  const ok = await deleteInstagramReel(id);
  if (!ok) {
    return NextResponse.json({ error: "Reel not found" }, { status: 404 });
  }

  const store = await getInstagramReelsStore();
  return NextResponse.json({ deleted: true, store });
}
