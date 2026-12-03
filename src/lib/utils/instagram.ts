export interface ParsedInstagramReel {
  shortcode: string;
  canonicalUrl: string;
  embedUrl: string;
}

/**
 * Validates and normalizes an Instagram Reel URL.
 * Strips all tracking query parameters (e.g. ?igsh=..., ?utm_source=...) and fragments.
 */
export function parseInstagramReelUrl(rawUrl: string): ParsedInstagramReel | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase();
    if (!host.endsWith("instagram.com") && !host.endsWith("instagr.am")) {
      return null;
    }

    const match = url.pathname.match(/\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i);
    if (!match || !match[1]) {
      return null;
    }

    const shortcode = match[1];
    return {
      shortcode,
      canonicalUrl: `https://www.instagram.com/reel/${shortcode}/`,
      embedUrl: `https://www.instagram.com/reel/${shortcode}/embed/`,
    };
  } catch {
    return null;
  }
}
