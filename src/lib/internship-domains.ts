export const INTERNSHIP_DOMAINS = [
  "Website Development",
  "Custom & Billing Software",
  "AI Automation",
  "WhatsApp Chatbot",
  "Digital Marketing",
  "Meta Ads Management",
  "SEO & Content Growth",
  "Other",
] as const;

// Kept for the existing applications already stored with these role labels.
export const LEGACY_INTERNSHIP_TRACKS = [
  "Full Stack Web Development",
] as const;

export const APPROVED_INTERNSHIP_DOMAINS = [
  ...INTERNSHIP_DOMAINS,
  ...LEGACY_INTERNSHIP_TRACKS,
] as const;
