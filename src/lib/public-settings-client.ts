export type PublicSettings = {
  instagramVisible?: boolean;
  reviewsSectionVisible?: boolean;
  reviewImageUrl?: string;
  reviewImageAlt?: string;
  reviewImageWidth?: number;
  reviewImageHeight?: number;
  googleReviewWriteUrl?: string;
  googleReviewsViewUrl?: string;
  whatsappNumber?: string;
};

let settingsRequest: Promise<PublicSettings> | null = null;
export function getPublicSettings(): Promise<PublicSettings> {
  settingsRequest ||= fetch("/api/public-settings", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Could not load public settings.");
      return response.json() as Promise<PublicSettings>;
    })
    .catch((error) => { settingsRequest = null; throw error; });
  return settingsRequest;
}
