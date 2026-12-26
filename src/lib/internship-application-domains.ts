export const INTERNSHIP_APPLICATION_DOMAINS = [
  "Website Development",
  "Custom & Billing Software",
  "AI Automation",
  "WhatsApp Chatbot",
  "Digital Marketing",
  "Other",
] as const;

// Keep previously accepted values for older clients and existing applications.
export const LEGACY_INTERNSHIP_APPLICATION_DOMAINS = [
  "Full Stack Web Development",
  "Meta Ads Management",
] as const;

export const ACCEPTED_INTERNSHIP_APPLICATION_DOMAINS = [
  ...INTERNSHIP_APPLICATION_DOMAINS,
  ...LEGACY_INTERNSHIP_APPLICATION_DOMAINS,
] as const;
