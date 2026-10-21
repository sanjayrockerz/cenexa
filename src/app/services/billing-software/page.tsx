import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = { title: "Billing Software | Cenexa Systems", description: "Invoicing, receipts, inventory, stock alerts, records, branches and reports." };
export default function Page() { return <ServicePage slug="billing-software" />; }
