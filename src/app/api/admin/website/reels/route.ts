import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdminApiRequest } from "@/lib/auth/verify-admin-api";
import {
  getInstagramReelsStore,
  createInstagramReel,
  updateInstagramReel,
  reorderInstagramReels,
  assignReelToPlacement,
  removeReelFromPlacement,
  deleteInstagramReel,
  setInstagramReelsSectionVisible,
} from "@/lib/data/reels";
import type { ReelPlacement, WebsiteContentStatus } from "@/types/admin";

export const dynamic = "force-dynamic";

function revalidateReelPages() {
  try {
    revalidatePath("/");
    revalidatePath("/services/digital-marketing");
    revalidatePath("/admin/website/reels");
  } catch {
    // Ignore when executed outside Next request context
  }
}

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
    const placements: ReelPlacement[] = Array.isArray(body.placements)
      ? body.placements.filter((p: unknown): p is ReelPlacement => p === "HOMEPAGE" || p === "DIGITAL_MARKETING")
      : body.placement === "HOMEPAGE" || body.placement === "DIGITAL_MARKETING"
      ? [body.placement]
      : ["HOMEPAGE"];

    const created = await createInstagramReel({
      reelUrl: String(body.reelUrl || ""),
      title: body.title ? String(body.title) : undefined,
      thumbnailUrl: body.thumbnailUrl !== undefined ? (body.thumbnailUrl ? String(body.thumbnailUrl) : null) : undefined,
      videoUrl: body.videoUrl !== undefined ? (body.videoUrl ? String(body.videoUrl) : null) : undefined,
      displayOrder:
        typeof body.displayOrder === "number" ? body.displayOrder : undefined,
      enabled: typeof body.enabled === "boolean" ? body.enabled : true,
      placements,
    });
    revalidateReelPages();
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
      revalidateReelPages();
      return NextResponse.json({ store });
    }

    // 2. Reorder reels within a placement
    if (Array.isArray(body.orderedIds)) {
      const placement: ReelPlacement =
        body.placement === "DIGITAL_MARKETING" ? "DIGITAL_MARKETING" : "HOMEPAGE";
      await reorderInstagramReels(body.orderedIds.map(String), placement);
      revalidateReelPages();
      const store = await getInstagramReelsStore();
      return NextResponse.json({ store });
    }

    // 2b. Assign reel to a placement
    if (body.assignPlacement && body.assignPlacement.reelId) {
      const pl: ReelPlacement =
        body.assignPlacement.placement === "DIGITAL_MARKETING" ? "DIGITAL_MARKETING" : "HOMEPAGE";
      await assignReelToPlacement(String(body.assignPlacement.reelId), pl);
      revalidateReelPages();
      const store = await getInstagramReelsStore();
      return NextResponse.json({ store });
    }

    // 2c. Remove reel from a placement (preserves reel & other placements)
    if (body.removePlacement && body.removePlacement.reelId) {
      const pl: ReelPlacement =
        body.removePlacement.placement === "DIGITAL_MARKETING" ? "DIGITAL_MARKETING" : "HOMEPAGE";
      await removeReelFromPlacement(String(body.removePlacement.reelId), pl);
      revalidateReelPages();
      const store = await getInstagramReelsStore();
      return NextResponse.json({ store });
    }

    // 3. Update individual reel
    if (!body.id) {
      return NextResponse.json({ error: "Missing reel id" }, { status: 400 });
    }

    const placements = Array.isArray(body.placements)
      ? body.placements.filter((p: unknown): p is ReelPlacement => p === "HOMEPAGE" || p === "DIGITAL_MARKETING")
      : undefined;

    const updated = await updateInstagramReel(String(body.id), {
      reelUrl: body.reelUrl !== undefined ? String(body.reelUrl) : undefined,
      title: body.title !== undefined ? String(body.title) : undefined,
      thumbnailUrl: body.thumbnailUrl !== undefined ? (body.thumbnailUrl ? String(body.thumbnailUrl) : null) : undefined,
      videoUrl: body.videoUrl !== undefined ? (body.videoUrl ? String(body.videoUrl) : null) : undefined,
      displayOrder:
        typeof body.displayOrder === "number" ? body.displayOrder : undefined,
      enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
      status: body.status as WebsiteContentStatus | undefined,
      placements,
    });

    if (!updated) {
      return NextResponse.json({ error: "Reel not found" }, { status: 404 });
    }

    revalidateReelPages();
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

  revalidateReelPages();
  const store = await getInstagramReelsStore();
  return NextResponse.json({ deleted: true, store });
}
