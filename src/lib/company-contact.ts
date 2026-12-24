/** Verified public contact values shared by the website and customer documents. */
export const COMPANY_PUBLIC_EMAIL = "cenexasystems@gmail.com";
export const COMPANY_PUBLIC_PHONE = "+91 99949 81576";
export const COMPANY_RED_HILLS_ADDRESS = "Mahalakshmi Nagar, GNT Road, Red Hills, Naravarikuppam, Tamil Nadu - 600052";

export const COMPANY_BANK_DETAILS = {
  accountHolder: "CENEXA SYSTEMS",
  bankName: "IDFC FIRST Bank",
  accountNumber: "89253064340",
  ifscCode: "IDFB0080132",
  branch: "Perambur",
  gpayNumber: "8925306434",
} as const;

export function invoiceCompanyContact(settings: Record<string, unknown>) {
  return {
    address: COMPANY_RED_HILLS_ADDRESS,
    email: COMPANY_PUBLIC_EMAIL,
    phone: COMPANY_PUBLIC_PHONE,
    bankAccountHolder: COMPANY_BANK_DETAILS.accountHolder,
    bankName: COMPANY_BANK_DETAILS.bankName,
    accountNumber: COMPANY_BANK_DETAILS.accountNumber,
    ifscCode: COMPANY_BANK_DETAILS.ifscCode,
    bankBranch: COMPANY_BANK_DETAILS.branch,
    gpayNumber: COMPANY_BANK_DETAILS.gpayNumber,
    upiId: String(settings.upi_id || ""),
  };
}
