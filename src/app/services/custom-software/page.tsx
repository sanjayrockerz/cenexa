import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = { title: "Custom Software | Cenexa Systems", description: "Industry-specific software for clinics, schools, gyms, salons, inventory and operations." };
export default function Page() { return <ServicePage slug="custom-software" />; }
