import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = { title: "Website Development | Cenexa Systems", description: "Corporate websites, e-commerce, catalogues, booking websites, multilingual sites and launch support." };
export default function Page() { return <ServicePage slug="website-development" />; }
