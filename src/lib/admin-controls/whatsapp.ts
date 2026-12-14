export function buildWhatsAppUrl(phone: string | undefined, message: string): string | null {
  let digits = (phone || "").trim().replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  const normalized = digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function invoiceWhatsAppMessage(input: {
  customerName: string;
  invoiceNumber: string;
  amountPaise: number;
  balancePaise: number;
  status: string;
  description?: string;
  issueDate?: string;
}) {
  const service = input.description?.trim() || "the services provided";
  if (input.status.toUpperCase() === "PAID" || input.balancePaise <= 0) {
    return [
      `Hello ${input.customerName} 👋`, "", "Thank you for your payment!", "", "✅ *Payment Confirmed*",
      `Invoice No: ${input.invoiceNumber}`, `Invoice Total: ${formatRupees(input.amountPaise)}`,
      "Payment Status: Fully Paid", "", "Your invoice is ready for your records.",
      "We appreciate your trust in Cenexa Systems and look forward to supporting your business. 🤝", "", "Warm regards,", "*Cenexa Systems*",
    ].join("\n");
  }
  if (input.balancePaise < input.amountPaise) {
    return [
      `Hello ${input.customerName} 👋`, "", "Thank you for your payment towards your Cenexa Systems invoice.", "", "💳 *Payment Update*",
      `Invoice No: ${input.invoiceNumber}`, `Invoice Total: ${formatRupees(input.amountPaise)}`,
      `Amount Received: ${formatRupees(input.amountPaise - input.balancePaise)}`,
      `Remaining Balance: ${formatRupees(input.balancePaise)}`, "", "Your payment has been recorded successfully.",
      "Thank you for your continued trust and support. 🤝", "", "*Cenexa Systems*",
    ].join("\n");
  }
  return [
    `Hello ${input.customerName} 👋`, "", "Greetings from *Cenexa Systems*!", "",
    "Please find your invoice for the services provided.", "", "📄 *Invoice Details*",
    `Invoice No: ${input.invoiceNumber}`, ...(input.issueDate ? [`Invoice Date: ${input.issueDate}`] : []), `Service: ${service}`, `Total Amount: ${formatRupees(input.amountPaise)}`,
    "", "Thank you for choosing Cenexa Systems. We truly appreciate your business and look forward to working with you again. 🤝", "", "Best regards,", "*Cenexa Systems*",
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
    `Hello ${input.customerName} 👋`, "", "We have successfully recorded your payment.", "", "🧾 *Payment Receipt*",
    `Receipt No: ${input.receiptNumber}`,
    ...(input.linkedRecord ? [`Invoice No: ${input.linkedRecord}`] : []),
    `Amount Received: ${formatRupees(input.amountPaise)}`, `Payment Date: ${input.paymentDate}`,
    `Payment Method: ${input.paymentMethod}`,
    ...(input.balancePaise !== undefined ? [`Remaining Balance: ${formatRupees(input.balancePaise)}`] : []),
    "", "Thank you for your prompt payment. We appreciate your continued support! 🙏", "", "*Cenexa Systems*",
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
    `Hello ${input.customerName} 👋`, "", "This is a friendly payment reminder from *Cenexa Systems*.", "",
    input.instalmentNumber ? "📅 *Instalment Details*" : "📅 *Payment Reminder*",
    ...(reference ? [reference] : []), ...(input.instalmentNumber ? [instalment, `Instalment Amount: ${formatRupees(input.balancePaise)}`] : [instalment]),
    `Due Date: ${input.dueDate}`, "", "Kindly arrange the payment at your convenience. If you have already paid, please share the payment reference so we can update our records.",
    "Thank you for your cooperation. 🙏", "", "*Cenexa Systems*",
  ].join("\n");
}

function formatRupees(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
