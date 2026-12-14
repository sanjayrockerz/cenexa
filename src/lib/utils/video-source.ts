export type ResolvedVideoSource =
  | { kind: "youtube" | "vimeo"; embedUrl: string; openUrl: string }
  | { kind: "file"; src: string; openUrl: string }
  | { kind: "external"; openUrl: string }
  | { kind: "invalid" };

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const VIDEO_FILE = /\.(mp4|m4v|webm|mov|ogv)$/i;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function getYouTubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (url.pathname === "/watch") return url.searchParams.get("v");
  if (["embed", "shorts", "live", "v"].includes(parts[0] || "")) return parts[1] || null;
  return null;
}

export function resolveVideoSource(value: string): ResolvedVideoSource {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return { kind: "invalid" };

    const host = url.hostname.toLowerCase();
    if (YOUTUBE_HOSTS.has(host)) {
      const id = getYouTubeId(url);
      if (!id || !YOUTUBE_ID.test(id)) return { kind: "invalid" };
      return {
        kind: "youtube",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
        openUrl: `https://www.youtube.com/watch?v=${id}`,
      };
    }

    if (VIMEO_HOSTS.has(host)) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = [...parts].reverse().find((part) => /^\d+$/.test(part));
      if (id) return { kind: "vimeo", embedUrl: `https://player.vimeo.com/video/${id}`, openUrl: url.href };
      return { kind: "invalid" };
    }

    const isSupabaseStorageVideo =
      host.endsWith(".supabase.co") && url.pathname.includes("/storage/v1/object/public/testimonials/");
    if (VIDEO_FILE.test(url.pathname) || isSupabaseStorageVideo) {
      return { kind: "file", src: url.href, openUrl: url.href };
    }

    return { kind: "external", openUrl: url.href };
  } catch {
    return { kind: "invalid" };
  }
}

export function normalizeVideoUrl(value: string): string {
  const source = resolveVideoSource(value);
  if (source.kind === "invalid") {
    throw new Error("Enter a valid YouTube, Vimeo, or HTTPS video URL.");
  }
  if (source.kind === "youtube" || source.kind === "vimeo") return source.embedUrl;
  return source.kind === "file" ? source.src : source.openUrl;
}
