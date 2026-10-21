import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = { title: "AI Automation | Cenexa Systems", description: "AI-assisted lead qualification, support, document processing, reminders, reports and workflows." };
export default function Page() { return <ServicePage slug="ai-automation" />; }
