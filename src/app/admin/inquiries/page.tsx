import { redirect } from "next/navigation";

/** The public enquiry flow now opens WhatsApp; this route remains for old bookmarks. */
export default function RetiredInquiriesPage() {
  redirect("/admin/projects");
}
