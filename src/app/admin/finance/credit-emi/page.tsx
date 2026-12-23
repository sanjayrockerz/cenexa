import { redirect } from "next/navigation";

/** Historical installment obligations are settled from the Payments workspace. */
export default function RetiredEmiPage() {
  redirect("/admin/finance/payments");
}
