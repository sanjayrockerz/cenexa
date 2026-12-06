import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { drawCompanyBadgeOrLogo } from "./logo-helper";
import { sanitizePdfValue } from "./text";

export interface PaymentReceiptPdfInput {
  companyName: string;
  legalName?: string;
  companyAddress?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyGstin?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  customerName: string;
  customerCode?: string;
  paymentNumber: string;
  paymentDate: string;
  paymentMode: string;
  amountPaise: number;
  referenceNote?: string;
  allocationLabel: string;
  linkedDocument?: string;
  remainingBalancePaise?: number;
}

const money = (paise: number) => `Rs. ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function generatePaymentReceiptPdf(input: PaymentReceiptPdfInput, logoBytes?: Uint8Array) {
  input = sanitizePdfValue(input);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.07, 0.15, 0.29);
  const blue = rgb(0.07, 0.29, 0.91);
  const slate = rgb(0.38, 0.43, 0.51);
  const line = rgb(0.88, 0.90, 0.93);
  const left = 46;
  let y = 790;

  await drawCompanyBadgeOrLogo(pdf, page, { x: left, yTop: y, size: 36, companyName: input.companyName, logoBytes, badgeColor: blue, fontBold: bold });
  page.drawText(input.companyName.toUpperCase(), { x: left + 47, y: y - 14, size: 14, font: bold, color: navy });
  page.drawText(input.legalName || input.companyName, { x: left + 47, y: y - 28, size: 8, font: regular, color: slate });
  page.drawText("PAYMENT RECEIPT", { x: 385, y: y - 12, size: 13, font: bold, color: navy });
  page.drawText(input.paymentNumber, { x: 385, y: y - 28, size: 9, font: bold, color: blue });
  y -= 56;
  const companyDetails = [input.companyAddress, [input.companyEmail, input.companyPhone].filter(Boolean).join(" · "), input.companyGstin ? `GSTIN ${input.companyGstin}` : ""].filter(Boolean);
  for (const detail of companyDetails) {
    if (!detail) continue;
    page.drawText(detail, { x: left, y, size: 8, font: regular, color: slate });
    y -= 12;
  }
  page.drawLine({ start: { x: left, y: y - 3 }, end: { x: 549, y: y - 3 }, thickness: 1.2, color: navy });
  y -= 38;

  page.drawText("RECEIVED FROM", { x: left, y, size: 8, font: bold, color: slate });
  page.drawText(input.customerName, { x: left, y: y - 19, size: 16, font: bold, color: navy });
  if (input.customerCode) page.drawText(`Customer code  ${input.customerCode}`, { x: left, y: y - 34, size: 9, font: regular, color: slate });

  const metaX = 365;
  const metaRows: [string, string][] = [["Received on", input.paymentDate], ["Payment method", input.paymentMode.replaceAll("_", " ")], ["Allocation", input.allocationLabel.replaceAll("_", " ")]];
  if (input.linkedDocument) metaRows.push(["Linked record", input.linkedDocument]);
  let my = y;
  for (const [label, value] of metaRows) {
    page.drawText(label, { x: metaX, y: my, size: 8, font: regular, color: slate });
    page.drawText(value.slice(0, 38), { x: metaX + 92, y: my, size: 8.5, font: bold, color: navy });
    my -= 15;
  }

  y = Math.min(y - 58, my - 12);
  page.drawRectangle({ x: left, y: y - 76, width: 503, height: 82, color: rgb(0.95, 0.97, 1) });
  page.drawText("AMOUNT RECEIVED", { x: left + 18, y: y - 25, size: 8, font: bold, color: slate });
  page.drawText(money(input.amountPaise), { x: left + 18, y: y - 55, size: 22, font: bold, color: navy });
  y -= 112;

  const rows: [string, string][] = [["Receipt reference", input.paymentNumber], ["Transaction reference / note", input.referenceNote || "Not provided"]];
  if (input.remainingBalancePaise !== undefined) rows.push(["Remaining linked balance", money(input.remainingBalancePaise)]);
  for (const [label, value] of rows) {
    page.drawText(label, { x: left, y, size: 9, font: regular, color: slate });
    page.drawText(value, { x: 265, y, size: 9, font: bold, color: navy });
    page.drawLine({ start: { x: left, y: y - 7 }, end: { x: 549, y: y - 7 }, thickness: 0.5, color: line });
    y -= 24;
  }

  const paymentDetails = [input.bankName ? `Bank: ${input.bankName}` : "", input.accountNumber ? `Account: ${input.accountNumber}` : "", input.ifscCode ? `IFSC: ${input.ifscCode}` : "", input.upiId ? `UPI: ${input.upiId}` : ""].filter(Boolean);
  if (paymentDetails.length) {
    y -= 12;
    page.drawText("PAYMENT DETAILS", { x: left, y, size: 8, font: bold, color: navy });
    y -= 15;
    for (const detail of paymentDetails) { page.drawText(detail, { x: left, y, size: 8, font: regular, color: slate }); y -= 12; }
  }

  page.drawLine({ start: { x: left, y: 72 }, end: { x: 549, y: 72 }, thickness: 0.7, color: line });
  page.drawText("Generated from a recorded payment entry. This receipt confirms the recorded transaction only.", { x: left, y: 56, size: 7.5, font: regular, color: slate });
  page.drawText("CENEXA SYSTEMS  ·  PAYMENT RECORD", { x: left, y: 40, size: 7, font: bold, color: navy });
  return pdf.save();
}
