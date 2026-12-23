import { createWhatsAppUrl } from "@/lib/whatsapp";

export function buildWhatsAppUrl(phone: string | undefined, message: string): string | null {
  return phone ? createWhatsAppUrl(phone, message) : null;
}

export function invoiceWhatsAppMessage(input: {
  customerName: string;
  invoiceNumber: string;
  amountPaise: number;
  balancePaise: number;
  status: string;
  shareUrl: string;
  description?: string;
  issueDate?: string;
}) {
  const service = input.description?.trim() || "the services provided";
  if (input.status.toUpperCase() === "PAID" || input.balancePaise <= 0) {
    return [
      `Dear ${input.customerName},`, "", "Greetings from *Cenexa Systems*.", "", "\u{2705} *Payment received*",
      `Invoice: ${input.invoiceNumber}`, `Invoice total: ${formatRupees(input.amountPaise)}`,
      "Payment status: Paid", "", "\u{1F4C4} View or download your invoice:", input.shareUrl,
      "Thank you for your continued trust. Please contact us if you need any assistance. \u{1F91D}", "", "Kind regards,", "*Cenexa Systems*",
    ].join("\n");
  }
  if (input.balancePaise < input.amountPaise) {
    return [
      `Dear ${input.customerName},`, "", "Greetings from *Cenexa Systems*.", "", "\u{1F4B3} *Payment update*",
      `Invoice: ${input.invoiceNumber}`, `Invoice total: ${formatRupees(input.amountPaise)}`,
      `Payment received: ${formatRupees(input.amountPaise - input.balancePaise)}`,
      `Balance remaining: ${formatRupees(input.balancePaise)}`, "", "\u{1F4C4} View or download your invoice:", input.shareUrl,
      "Thank you for your payment. Kindly let us know if you would like any clarification. \u{1F64F}", "", "Kind regards,", "*Cenexa Systems*",
    ].join("\n");
  }
  return [
    `Dear ${input.customerName},`, "", "Greetings from *Cenexa Systems*.", "", "\u{1F4C4} *Invoice details*",
    `Invoice: ${input.invoiceNumber}`, ...(input.issueDate ? [`Invoice date: ${input.issueDate}`] : []), `Service: ${service}`, `Total amount: ${formatRupees(input.amountPaise)}`,
    "", "View or download your invoice securely using this link:", input.shareUrl,
    "Kindly review it at your convenience. If you have any questions, we will be pleased to assist.", "", "Thank you for your trust in Cenexa Systems. \u{1F91D}", "", "Kind regards,", "*Cenexa Systems*",
  ].join("\n");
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
  return [
    `Hello ${input.customerName} \u{1F44B}`, "", "We have successfully recorded your payment.", "", "\u{1F9FE} *Payment Receipt*",
    `Receipt No: ${input.receiptNumber}`,
    ...(input.linkedRecord ? [`Invoice No: ${input.linkedRecord}`] : []),
    `Amount Received: ${formatRupees(input.amountPaise)}`, `Payment Date: ${input.paymentDate}`,
    `Payment Method: ${input.paymentMethod}`,
    ...(input.balancePaise !== undefined ? [`Remaining Balance: ${formatRupees(input.balancePaise)}`] : []),
    "", "Thank you for your prompt payment. We appreciate your continued support! \u{1F64F}", "", "*Cenexa Systems*",
  ].join("\n");
}

export function paymentReminderWhatsAppMessage(input: {
  customerName: string;
  invoiceNumber?: string;
  obligationReference?: string;
  referenceLabel?: string;
  balancePaise: number;
  dueDate: string;
  instalmentNumber?: number;
}) {
  const instalment = input.instalmentNumber ? `Instalment: ${input.instalmentNumber}` : `Amount Due: ${formatRupees(input.balancePaise)}`;
  const reference = input.invoiceNumber
    ? `Invoice No: ${input.invoiceNumber}`
    : input.obligationReference
      ? `${input.referenceLabel || "Payment Reference"}: ${input.obligationReference}`
      : "";
  return [
    `Hello ${input.customerName} \u{1F44B}`, "", "This is a friendly payment reminder from *Cenexa Systems*.", "",
    input.instalmentNumber ? "\u{1F4C5} *Instalment Details*" : "\u{1F4C5} *Payment Reminder*",
    ...(reference ? [reference] : []), ...(input.instalmentNumber ? [instalment, `Instalment Amount: ${formatRupees(input.balancePaise)}`] : [instalment]),
    `Due Date: ${input.dueDate}`, "", "Kindly arrange the payment at your convenience. If you have already paid, please share the payment reference so we can update our records.",
    "Thank you for your cooperation. \u{1F64F}", "", "*Cenexa Systems*",
  ].join("\n");
}

function formatRupees(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(paise / 100);
}
