import { redirect } from "next/navigation";

export default function LegacyReferralsRedirectPage() {
  redirect("/admin/finance/reports");
}
