export const DEFAULT_WHATSAPP_NUMBER = "919994981576";

export const GENERAL_PUBLIC_WHATSAPP_MESSAGE = `Hello Cenexa Systems! 👋

I'm interested in exploring your technology and digital solutions to take my business to the next level. 🚀

I'd love to connect with your team to discuss my requirements, available services and pricing.

Looking forward to building something great together! 🤝

Thank you.`;

export const SERVICE_WHATSAPP_MESSAGES = {
  "website-development": `Hello Cenexa Systems! 👋

I'm looking to build a professional website that strengthens my brand and helps grow my business. 🌐

I'd love to discuss the available development packages, design possibilities, pricing and delivery timeline.

Looking forward to working with your team! 🚀`,
  "billing-software": `Hello Cenexa Systems! 👋

I'm interested in simplifying my business operations with your Billing and POS software. 🧾

I'd like to explore billing, inventory management, GST invoicing and business reporting features.

Could we arrange a product demonstration and discuss pricing? 🤝`,
  "custom-software": `Hello Cenexa Systems! 👋

I'm interested in developing a custom software solution tailored to my business requirements. 💻

I'd love to discuss my operational challenges, required features and implementation possibilities.

Looking forward to exploring a solution together! 🚀`,
  "ai-automation": `Hello Cenexa Systems! 👋

I'm interested in using AI automation to improve productivity and simplify repetitive business processes. 🤖

I'd like to understand how your automation solutions can support my business operations and growth.

Let's explore the possibilities! 🚀`,
  "whatsapp-chatbot": `Hello Cenexa Systems! 👋

I'm interested in implementing a WhatsApp chatbot to improve customer engagement and automate business communication. 💬

I'd like to discuss the available features, integrations and pricing.

Looking forward to connecting with your team! 🤝`,
  "digital-marketing": `Hello Cenexa Systems! 👋

I'm looking to grow my business through effective Facebook and Instagram advertising. 📈

I'd love to discuss campaign strategies, audience targeting, lead generation and advertising packages.

Looking forward to achieving meaningful results together! 🚀`,
} as const;

export type PublicServiceContext = keyof typeof SERVICE_WHATSAPP_MESSAGES;

export function buildConsultationWhatsAppMessage(input: {
  name: string;
  company?: string;
  email: string;
  service: string;
  reference: string;
  submittedAt: string;
  requirements: string;
}) {
  return [
    "Hello Cenexa Systems! 👋",
    "",
    "I've submitted a free consultation request through your website and I'm excited to explore how your team can help my business grow. 🚀",
    "",
    "📋 *Consultation Details*",
    `Name: ${input.name}`,
    input.company ? `Company: ${input.company}` : null,
    `Email: ${input.email}`,
    `Interested Service: ${input.service}`,
    `Reference: ${input.reference}`,
    `Submitted: ${input.submittedAt}`,
    "",
    "📝 *My Requirements*",
    input.requirements,
    "",
    "Looking forward to discussing the next steps with your team. 🤝",
    "",
    "Thank you!",
  ].filter((line): line is string => line !== null).join("\n");
}

export function buildInternshipWhatsAppMessage(input: {
  name: string;
  track: string;
  reference: string;
  submittedAt: string;
}) {
  return [
    "Hello Cenexa Systems Team! 👋",
    "",
    "I have successfully submitted my application for your internship program.",
    "",
    `🎓 Name: ${input.name}`,
    `💼 Internship Track: ${input.track}`,
    `📄 Application Reference: ${input.reference}`,
    `📅 Submitted On: ${input.submittedAt}`,
    "",
    "I am excited about the opportunity to learn and contribute to real-world projects at Cenexa Systems.",
    "",
    "Thank you for considering my application. I look forward to hearing from your team! 🚀",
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
  const digits = `${countryCode || "+91"}${number || "9994981576"}`.replace(/\D/g, "");
  return digits || DEFAULT_WHATSAPP_NUMBER;
}

export function buildWhatsAppUrl(message: string, number = DEFAULT_WHATSAPP_NUMBER) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits || DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message.trim())}`;
}
