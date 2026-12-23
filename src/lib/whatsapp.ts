export const DEFAULT_WHATSAPP_NUMBER = "919994981576";

export function normalizeWhatsAppNumber(phone: string | undefined | null): string | null {
  let digits = (phone || "").trim().replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** Builds a click-to-chat URL with exactly one UTF-8 encoding pass. */
export function createWhatsAppUrl(phone: string, message: string): string | null {
  const recipient = normalizeWhatsAppNumber(phone);
  if (!recipient || !message.trim()) return null;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppUrl(message: string, number = DEFAULT_WHATSAPP_NUMBER) {
  return createWhatsAppUrl(number, message) || `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const GENERAL_PUBLIC_WHATSAPP_MESSAGE = `Hello Cenexa Systems! \u{1F44B}

I'm interested in exploring your technology and digital solutions to take my business to the next level. \u{1F680}

I'd love to connect with your team to discuss my requirements, available services and pricing.

Looking forward to building something great together! \u{1F91D}

Thank you.`;

export const SERVICE_WHATSAPP_MESSAGES = {
  "website-development": `Hello Cenexa Systems! \u{1F44B}

I'm looking to build a professional website that strengthens my brand and helps grow my business. \u{1F310}

I'd love to discuss the available development packages, design possibilities, pricing and delivery timeline.

Looking forward to working with your team! \u{1F680}`,
  "custom-billing-software": `Hello Cenexa Systems! \u{1F44B}

I'm interested in Custom & Billing Software tailored to my business operations, invoicing and inventory. \u{1F4BB}\u{1F9FE}

I'd love to discuss my operational challenges, GST billing/inventory features and implementation possibilities.

Looking forward to exploring a solution together! \u{1F680}`,
  "ai-automation-whatsapp-chatbots": `Hello Cenexa Systems! \u{1F44B}

I'm interested in AI Automation and WhatsApp Chatbots to automate workflows, qualify leads and improve customer support. \u{1F916}\u{1F4AC}

I'd like to discuss the available features, integrations, reminders and pricing.

Looking forward to connecting with your team! \u{1F91D}`,
  "digital-marketing": `Hello Cenexa Systems! \u{1F44B}

I'm looking to grow my business through effective Facebook and Instagram advertising. \u{1F4C8}

I'd love to discuss campaign strategies, audience targeting, lead generation and advertising packages.

Looking forward to achieving meaningful results together! \u{1F680}`,
} as const;

export type PublicServiceContext = keyof typeof SERVICE_WHATSAPP_MESSAGES;

export function buildProjectEnquiryWhatsAppMessage(input: {
  name: string;
  company?: string;
  phone: string;
  email: string;
  service: string;
  location?: string;
  requirements: string;
}) {
  const optional = (label: string, value?: string) => value?.trim() ? `- ${label}: ${value.trim()}` : null;
  return [
    "\u{1F680} *NEW PROJECT ENQUIRY*",
    "",
    "Hello Cenexa Systems! I would like to discuss a project with your team.",
    "",
    "------------------------------",
    "",
    "\u{1F464} *CONTACT INFORMATION*",
    `- Name: ${input.name.trim()}`,
    optional("Company", input.company),
    `- Phone: ${input.phone.trim()}`,
    `- Email: ${input.email.trim()}`,
    "",
    "\u{1F4BC} *PROJECT INFORMATION*",
    `- Service: ${input.service.trim()}`,
    optional("Location", input.location),
    "",
    "\u{1F4DD} *PROJECT REQUIREMENTS*",
    input.requirements.trim(),
    "",
    "------------------------------",
    "",
    "Looking forward to discussing the project with your team.",
    "",
    "Thank you!",
  ].filter((line): line is string => line !== null).join("\n");
}

/** Backward-compatible name for existing consultation message consumers. */
export function buildConsultationWhatsAppMessage(input: {
  name: string;
  company?: string;
  email: string;
  service: string;
  reference?: string;
  submittedAt?: string;
  requirements: string;
  phone?: string;
  location?: string;
}) {
  return buildProjectEnquiryWhatsAppMessage({
    name: input.name,
    company: input.company,
    email: input.email,
    service: input.service,
    requirements: input.requirements,
    phone: input.phone || "",
    location: input.location,
  });
}

export function buildInternshipWhatsAppMessage(input: {
  name: string;
  track: string;
  reference: string;
  submittedAt: string;
}) {
  return [
    "Hello Cenexa Systems Team! \u{1F44B}",
    "",
    "I have successfully submitted my application for your internship program.",
    "",
    `\u{1F393} Name: ${input.name}`,
    `\u{1F4BC} Internship Track: ${input.track}`,
    `\u{1F4C4} Application Reference: ${input.reference}`,
    `\u{1F4C5} Submitted On: ${input.submittedAt}`,
    "",
    "I am excited about the opportunity to learn and contribute to real-world projects at Cenexa Systems.",
    "",
    "Thank you for considering my application. I look forward to hearing from your team! \u{1F680}",
    "",
    "Regards,",
    input.name,
  ].join("\n");
}

export function formatSubmissionTimeIST(timestamp: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(timestamp)) + " IST";
}

export function configuredWhatsAppNumber(countryCode?: string, number?: string) {
  return normalizeWhatsAppNumber(`${countryCode || "+91"}${number || "9994981576"}`) || DEFAULT_WHATSAPP_NUMBER;
}
