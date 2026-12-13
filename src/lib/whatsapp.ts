export const DEFAULT_WHATSAPP_NUMBER = "919994981576";

export function configuredWhatsAppNumber(countryCode?: string, number?: string) {
  const digits = `${countryCode || "+91"}${number || "9994981576"}`.replace(/\D/g, "");
  return digits || DEFAULT_WHATSAPP_NUMBER;
}

export function buildWhatsAppUrl(message: string, number = DEFAULT_WHATSAPP_NUMBER) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits || DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message.trim())}`;
}
