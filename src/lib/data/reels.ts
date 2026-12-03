import "server-only";
import type { InstagramReelEntity, WebsiteContentStatus } from "@/types/admin";
import { parseInstagramReelUrl } from "@/lib/utils/instagram";
import { recordAudit } from "./audit";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ReelsStorePayload {
  sectionVisible: boolean;
  reels: InstagramReelEntity[];
  updatedAt: string;
}

function getSupabaseOrThrow() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }
  return supabase;
}

export async function getInstagramReelsStore(): Promise<ReelsStorePayload> {
  const supabase = getSupabaseOrThrow();

  const [{ data: reelsData, error: reelsErr }, { data: settingsData, error: setErr }] =
    await Promise.all([
      supabase
        .from("instagram_reels")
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
  if (setErr) {
    throw new Error(`Failed to fetch reels visibility setting: ${setErr.message}`);
  }

  const rows = (reelsData || []) as Record<string, unknown>[];
  const mapped: InstagramReelEntity[] = rows.map((r) => ({
    id: String(r.id),
    reelUrl: String(r.reel_url),
    shortcode: String(r.shortcode),
    title: r.title ? String(r.title) : undefined,
    displayOrder: Number(r.display_order || 1),
    enabled: Boolean(r.enabled),
    status: (r.status || "PUBLISHED") as WebsiteContentStatus,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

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

export async function getPublicInstagramReels(): Promise<{
  sectionVisible: boolean;
  reels: InstagramReelEntity[];
}> {
  const store = await getInstagramReelsStore();
  if (!store.sectionVisible) {
    return { sectionVisible: false, reels: [] };
  }
  const visibleReels = store.reels
    .filter((r) => r.enabled && r.status === "PUBLISHED")
    .sort((a, b) => a.displayOrder - b.displayOrder);
  return { sectionVisible: true, reels: visibleReels };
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
  displayOrder?: number;
  enabled?: boolean;
}): Promise<InstagramReelEntity> {
  const parsed = parseInstagramReelUrl(input.reelUrl);
  if (!parsed) {
    throw new Error(
      "Invalid Instagram Reel URL. Expected format: https://www.instagram.com/reel/<id>/"
    );
  }

  const supabase = getSupabaseOrThrow();
  const existing = await getInstagramReelsStore();
  const nextOrder =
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
      display_order: nextOrder,
      enabled: input.enabled ?? true,
      status: "PUBLISHED",
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create Instagram reel: ${error?.message || "Unknown error"}`);
  }

  const r = data as Record<string, unknown>;
  const created: InstagramReelEntity = {
    id: String(r.id),
    reelUrl: String(r.reel_url),
    shortcode: String(r.shortcode),
    title: r.title ? String(r.title) : undefined,
    displayOrder: Number(r.display_order || nextOrder),
    enabled: Boolean(r.enabled),
    status: (r.status || "PUBLISHED") as WebsiteContentStatus,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };

  await recordAudit({
    action: "CREATE_INSTAGRAM_REEL",
    entityType: "WEBSITE",
    entityId: created.id,
    metadata: { reelUrl: created.reelUrl, title: created.title },
  });

  return created;
}

export async function updateInstagramReel(
  id: string,
  patch: Partial<{
    reelUrl: string;
    title: string;
    displayOrder: number;
    enabled: boolean;
    status: WebsiteContentStatus;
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

  await recordAudit({
    action: "UPDATE_INSTAGRAM_REEL",
    entityType: "WEBSITE",
    entityId: id,
    metadata: { changes: Object.keys(patch) },
  });

  const r = data as Record<string, unknown>;
  return {
    id: String(r.id),
    reelUrl: String(r.reel_url),
    shortcode: String(r.shortcode),
    title: r.title ? String(r.title) : undefined,
    displayOrder: Number(r.display_order || 1),
    enabled: Boolean(r.enabled),
    status: (r.status || "PUBLISHED") as WebsiteContentStatus,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function reorderInstagramReels(
  orderedIds: string[]
): Promise<InstagramReelEntity[]> {
  const supabase = getSupabaseOrThrow();
  const now = new Date().toISOString();

  await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from("instagram_reels")
        .update({ display_order: index + 1, updated_at: now } as never)
        .eq("id", id)
    )
  );

  await recordAudit({
    action: "REORDER_INSTAGRAM_REELS",
    entityType: "WEBSITE",
    metadata: { orderedIds },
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
