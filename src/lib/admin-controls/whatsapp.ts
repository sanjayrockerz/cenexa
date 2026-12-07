export function buildWhatsAppUrl(phone: string | undefined, message: string): string | null {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function invoiceWhatsAppMessage(input: {
  customerName: string;
  invoiceNumber: string;
  amountPaise: number;
  balancePaise: number;
  status: string;
  description?: string;
}) {
  return `Hello ${input.customerName},\n\nYour invoice ${input.invoiceNumber} for ${input.description || "services"} is ${formatRupees(input.amountPaise)}.\nStatus: ${input.status}.\nOutstanding balance: ${formatRupees(input.balancePaise)}.\n\nThank you,\nCenexa Systems`;
}

export function paymentWhatsAppMessage(input: {
  customerName: string;
  receiptNumber: string;
  amountPaise: number;
  paymentMethod: string;
  paymentDate: string;
  linkedRecord?: string;
  balancePaise?: number;
}) {
  return `Hello ${input.customerName},\n\nWe received ${formatRupees(input.amountPaise)} through ${input.paymentMethod} on ${input.paymentDate}.\nReceipt: ${input.receiptNumber}.${input.linkedRecord ? `\nLinked record: ${input.linkedRecord}.` : ""}${input.balancePaise !== undefined ? `\nRemaining balance: ${formatRupees(input.balancePaise)}.` : ""}\n\nThank you,\nCenexa Systems`;
}

function formatRupees(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}
