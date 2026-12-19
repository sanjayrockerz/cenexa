import "server-only";
import type {
  InstagramReelEntity,
  InstagramReelPlacementEntity,
  ReelPlacement,
  WebsiteContentStatus,
} from "@/types/admin";
import { parseInstagramReelUrl } from "@/lib/utils/instagram";
import { recordAudit } from "./audit";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ReelsStorePayload {
  sectionVisible: boolean;
  reels: InstagramReelEntity[];
  updatedAt: string;
}

function sanitizeOptionalMediaUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return trimmed;
  } catch {
    throw new Error("Invalid media URL. Use an https:// URL or uploaded media path.");
  }
  throw new Error("Invalid media URL protocol.");
}

function getSupabaseOrThrow() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }
  return supabase;
}

function placementsFrom(supabase: ReturnType<typeof getSupabaseOrThrow>) {
  return (supabase as unknown as {
    from: (table: string) => ReturnType<ReturnType<typeof getSupabaseOrThrow>["from"]>;
  }).from("instagram_reel_placements");
}

export async function getInstagramReelsStore(): Promise<ReelsStorePayload> {
  const supabase = getSupabaseOrThrow();

  const [{ data: reelsData, error: reelsErr }, { data: placementsData, error: placeErr }, { data: settingsData, error: setErr }] =
    await Promise.all([
      supabase
        .from("instagram_reels")
        .select("*")
        .order("display_order", { ascending: true }),
      placementsFrom(supabase)
        .select("*")
        .order("display_order", { ascending: true }),
      supabase
        .from("website_public_settings")
        .select("instagram_reels_section_visible, updated_at")
        .limit(1)
        .maybeSingle(),
    ]);

  if (reelsErr) {
    throw new Error(`Failed to fetch Instagram reels: ${reelsErr.message}`);
  }
  if (placeErr) {
    throw new Error(`Failed to fetch reel placements: ${placeErr.message}`);
  }
  if (setErr) {
    throw new Error(`Failed to fetch reels visibility setting: ${setErr.message}`);
  }

  const placementMap = new Map<string, InstagramReelPlacementEntity[]>();
  for (const p of (placementsData || []) as Record<string, unknown>[]) {
    const reelId = String(p.reel_id);
    const arr = placementMap.get(reelId) || [];
    arr.push({
      id: String(p.id),
      reelId,
      placement: String(p.placement) as ReelPlacement,
      displayOrder: Number(p.display_order || 1),
    });
    placementMap.set(reelId, arr);
  }

  const rows = (reelsData || []) as Record<string, unknown>[];
  const mapped: InstagramReelEntity[] = rows.map((r) => {
    const id = String(r.id);
    return {
      id,
      reelUrl: String(r.reel_url),
      shortcode: String(r.shortcode),
      title: r.title ? String(r.title) : undefined,
      thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : undefined,
      videoUrl: r.video_url ? String(r.video_url) : undefined,
      displayOrder: Number(r.display_order || 1),
      enabled: Boolean(r.enabled),
      status: (r.status || "PUBLISHED") as WebsiteContentStatus,
      placements: placementMap.get(id) || [],
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });

  const settingsRow = settingsData as {
    instagram_reels_section_visible?: boolean;
    updated_at?: string;
  } | null;

  return {
    sectionVisible: settingsRow?.instagram_reels_section_visible !== false,
    reels: mapped,
    updatedAt: settingsRow?.updated_at || new Date().toISOString(),
  };
}

export async function getPublicInstagramReels(
  placement: ReelPlacement = "HOMEPAGE"
): Promise<{
  sectionVisible: boolean;
  reels: InstagramReelEntity[];
}> {
  const store = await getInstagramReelsStore();
  if (placement === "HOMEPAGE" && !store.sectionVisible) {
    return { sectionVisible: false, reels: [] };
  }

  const visibleReels = store.reels
    .filter((r) => r.enabled && r.status === "PUBLISHED")
    .map((r) => {
      const p = (r.placements || []).find((pl) => pl.placement === placement);
      return p ? { ...r, displayOrder: p.displayOrder } : null;
    })
    .filter((r): r is InstagramReelEntity => r !== null)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return { sectionVisible: visibleReels.length > 0, reels: visibleReels };
}

export async function setInstagramReelsSectionVisible(
  visible: boolean
): Promise<ReelsStorePayload> {
  const supabase = getSupabaseOrThrow();

  const { error } = await supabase
    .from("website_public_settings")
    .update({
      instagram_reels_section_visible: visible,
      updated_at: new Date().toISOString(),
    } as never)
    .neq("id", "ffffffff-ffff-ffff-ffff-ffffffffffff");

  if (error) {
    throw new Error(`Failed to update section visibility: ${error.message}`);
  }

  await recordAudit({
    action: "TOGGLE_INSTAGRAM_REELS_SECTION",
    entityType: "WEBSITE",
    metadata: { sectionVisible: visible },
  });

  return getInstagramReelsStore();
}

export async function createInstagramReel(input: {
  reelUrl: string;
  title?: string;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  displayOrder?: number;
  enabled?: boolean;
  placements?: ReelPlacement[];
}): Promise<InstagramReelEntity> {
  const parsed = parseInstagramReelUrl(input.reelUrl);
  if (!parsed) {
    throw new Error(
      "Invalid Instagram Reel URL. Expected format: https://www.instagram.com/reel/<id>/"
    );
  }

  const supabase = getSupabaseOrThrow();
  const existing = await getInstagramReelsStore();
  const targetPlacements: ReelPlacement[] =
    input.placements && input.placements.length > 0
      ? Array.from(new Set(input.placements))
      : ["HOMEPAGE"];

  const nextGlobalOrder =
    input.displayOrder ??
    (existing.reels.length > 0
      ? Math.max(...existing.reels.map((r) => r.displayOrder)) + 1
      : 1);

  const { data, error } = await supabase
    .from("instagram_reels")
    .insert({
      reel_url: parsed.canonicalUrl,
      shortcode: parsed.shortcode,
      title: input.title?.trim() || null,
      thumbnail_url: sanitizeOptionalMediaUrl(input.thumbnailUrl),
      video_url: sanitizeOptionalMediaUrl(input.videoUrl),
      display_order: nextGlobalOrder,
      enabled: input.enabled ?? true,
      status: "PUBLISHED",
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create Instagram reel: ${error?.message || "Unknown error"}`);
  }

  const r = data as Record<string, unknown>;
  const reelId = String(r.id);

  for (const pl of targetPlacements) {
    const existingForPlacement = existing.reels
      .flatMap((er) => er.placements || [])
      .filter((p) => p.placement === pl);
    const nextPlaceOrder =
      input.displayOrder ??
      (existingForPlacement.length > 0
        ? Math.max(...existingForPlacement.map((p) => p.displayOrder)) + 1
        : 1);
    await placementsFrom(supabase)
      .upsert(
        {
          reel_id: reelId,
          placement: pl,
          display_order: nextPlaceOrder,
          updated_at: new Date().toISOString(),
        } as never,
        { onConflict: "reel_id,placement" }
      );
  }

  const refreshed = await getInstagramReelsStore();
  const created = refreshed.reels.find((item) => item.id === reelId)!;

  await recordAudit({
    action: "CREATE_INSTAGRAM_REEL",
    entityType: "WEBSITE",
    entityId: created.id,
    metadata: { reelUrl: created.reelUrl, title: created.title, placements: targetPlacements },
  });

  return created;
}

export async function updateInstagramReel(
  id: string,
  patch: Partial<{
    reelUrl: string;
    title: string;
    thumbnailUrl: string | null;
    videoUrl: string | null;
    displayOrder: number;
    enabled: boolean;
    status: WebsiteContentStatus;
    placements: ReelPlacement[];
  }>
): Promise<InstagramReelEntity | null> {
  const supabase = getSupabaseOrThrow();
  const updateObj: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.reelUrl !== undefined) {
    const parsed = parseInstagramReelUrl(patch.reelUrl);
    if (!parsed) {
      throw new Error(
        "Invalid Instagram Reel URL. Expected format: https://www.instagram.com/reel/<id>/"
      );
    }
    updateObj.reel_url = parsed.canonicalUrl;
    updateObj.shortcode = parsed.shortcode;
  }
  if (patch.title !== undefined) updateObj.title = patch.title.trim() || null;
  if (patch.thumbnailUrl !== undefined) updateObj.thumbnail_url = sanitizeOptionalMediaUrl(patch.thumbnailUrl);
  if (patch.videoUrl !== undefined) updateObj.video_url = sanitizeOptionalMediaUrl(patch.videoUrl);
  if (patch.displayOrder !== undefined) updateObj.display_order = patch.displayOrder;
  if (patch.enabled !== undefined) updateObj.enabled = patch.enabled;
  if (patch.status !== undefined) updateObj.status = patch.status;

  const { data, error } = await supabase
    .from("instagram_reels")
    .update(updateObj as never)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update Instagram reel: ${error.message}`);
  }
  if (!data) return null;

  if (patch.placements !== undefined) {
    const desired = Array.from(new Set(patch.placements));
    const store = await getInstagramReelsStore();
    const current = store.reels.find((x) => x.id === id)?.placements || [];
    const currentSet = new Set(current.map((p) => p.placement));
    for (const pl of current) {
      if (!desired.includes(pl.placement)) {
        await placementsFrom(supabase).delete().eq("reel_id", id).eq("placement", pl.placement);
      }
    }
    for (const pl of desired) {
      if (!currentSet.has(pl)) {
        const existingForPlacement = store.reels.flatMap((x) => x.placements || []).filter((p) => p.placement === pl);
        const nextOrder = existingForPlacement.length > 0 ? Math.max(...existingForPlacement.map((p) => p.displayOrder)) + 1 : 1;
        await placementsFrom(supabase).upsert(
          { reel_id: id, placement: pl, display_order: nextOrder, updated_at: new Date().toISOString() } as never,
          { onConflict: "reel_id,placement" }
        );
      }
    }
  }

  await recordAudit({
    action: "UPDATE_INSTAGRAM_REEL",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { changes: Object.keys(patch) },
  });

  const refreshed = await getInstagramReelsStore();
  return refreshed.reels.find((item) => item.id === id) || null;
}

export async function assignReelToPlacement(
  reelId: string,
  placement: ReelPlacement,
  displayOrder?: number
): Promise<InstagramReelEntity[]> {
  const supabase = getSupabaseOrThrow();
  const store = await getInstagramReelsStore();
  const existingForPlacement = store.reels
    .flatMap((r) => r.placements || [])
    .filter((p) => p.placement === placement);
  const nextOrder =
    displayOrder ??
    (existingForPlacement.length > 0
      ? Math.max(...existingForPlacement.map((p) => p.displayOrder)) + 1
      : 1);

  const { error } = await placementsFrom(supabase)
    .upsert(
      {
        reel_id: reelId,
        placement,
        display_order: nextOrder,
        updated_at: new Date().toISOString(),
      } as never,
      { onConflict: "reel_id,placement" }
    );

  if (error) {
    throw new Error(`Failed to assign reel to ${placement}: ${error.message}`);
  }

  await recordAudit({
    action: "ASSIGN_REEL_PLACEMENT",
    entityType: "WEBSITE",
    entityId: reelId,
    metadata: { placement, displayOrder: nextOrder },
  });

  return (await getInstagramReelsStore()).reels;
}

export async function removeReelFromPlacement(
  reelId: string,
  placement: ReelPlacement
): Promise<InstagramReelEntity[]> {
  const supabase = getSupabaseOrThrow();
  const { error } = await placementsFrom(supabase)
    .delete()
    .eq("reel_id" as never, reelId)
    .eq("placement" as never, placement);

  if (error) {
    throw new Error(`Failed to remove reel from ${placement}: ${error.message}`);
  }

  await recordAudit({
    action: "REMOVE_REEL_PLACEMENT",
    entityType: "WEBSITE",
    entityId: reelId,
    metadata: { placement },
  });

  return (await getInstagramReelsStore()).reels;
}

export async function reorderInstagramReels(
  orderedIds: string[],
  placement: ReelPlacement = "HOMEPAGE"
): Promise<InstagramReelEntity[]> {
  const supabase = getSupabaseOrThrow();
  const now = new Date().toISOString();

  await Promise.all(
    orderedIds.map((id, index) =>
      placementsFrom(supabase)
        .update({ display_order: index + 1, updated_at: now } as never)
        .eq("reel_id" as never, id)
        .eq("placement" as never, placement)
    )
  );

  await recordAudit({
    action: "REORDER_INSTAGRAM_REELS",
    entityType: "WEBSITE",
    metadata: { placement, orderedIds },
  });

  const store = await getInstagramReelsStore();
  return store.reels;
}

export async function deleteInstagramReel(id: string): Promise<boolean> {
  const supabase = getSupabaseOrThrow();
  const { error } = await supabase.from("instagram_reels").delete().eq("id", id);
  if (error) {
    throw new Error(`Failed to delete Instagram reel: ${error.message}`);
  }

  await recordAudit({
    action: "DELETE_INSTAGRAM_REEL",
    entityType: "WEBSITE",
    entityId: id,
  });

  return true;
}
