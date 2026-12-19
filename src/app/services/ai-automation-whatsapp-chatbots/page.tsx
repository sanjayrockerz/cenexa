import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = {
  title: "AI Automation & WhatsApp Chatbots | Cenexa Systems",
  description: "Business process automation, WhatsApp chatbots, automated customer support, lead qualification, reminders, follow-ups and enquiry management.",
};
export default function Page() {
  return <ServicePage slug="ai-automation-whatsapp-chatbots" />;
}
