import type { Metadata } from "next";
import { ServicePage } from "@/components/service-page";
export const metadata: Metadata = {
  title: "Custom & Billing Software | Cenexa Systems",
  description: "Purpose-built industry software, GST billing, invoicing, inventory control, multi-branch operations and business reporting.",
};
export default function Page() {
  return <ServicePage slug="custom-billing-software" />;
}
