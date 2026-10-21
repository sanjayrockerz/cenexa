import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = { title: "WhatsApp Chatbot | Cenexa Systems", description: "Plan helpful WhatsApp journeys for replies, catalogues, orders, appointments and handoff." };
export default function Page() { return <ServicePage slug="whatsapp-chatbot" />; }
