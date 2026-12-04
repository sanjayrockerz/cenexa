import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";

export interface CreditNotePdfInput {
  refundNumber: string;
  refundType: string;
  refundMode: string;
  refundAmountPaise: number;
  reason: string;
  processedAt: string;
  originalReference: string;
  paymentReference?: string;
  companyName: string;
  companyAddress?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyGstin?: string;
  customerName: string;
  customerCode?: string;
  customerAddress?: string;
  customerGstin?: string;
  approvedByEmail?: string;
}

const fmtRs = (p: number) =>
  `Rs. ${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function generateCreditNotePdf(data: CreditNotePdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(11 / 255, 31 / 255, 64 / 255);
  const rose = rgb(190 / 255, 18 / 255, 60 / 255);
  const slate = rgb(100 / 255, 116 / 255, 139 / 255);
  const dark = rgb(30 / 255, 41 / 255, 59 / 255);
  const border = rgb(226 / 255, 232 / 255, 240 / 255);

  const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 50;

  const docTitle = data.refundMode === "CREDIT_NOTE" ? "CREDIT NOTE" : "REFUND VOUCHER";
  page.drawText(data.companyName.toUpperCase(), { x: MARGIN, y, size: 13, font: fontBold, color: navy });
  page.drawText(docTitle, { x: PAGE_W - 190, y, size: 16, font: fontBold, color: rose });
  y -= 14;
  page.drawText(
    [data.companyAddress, data.companyEmail, data.companyPhone, data.companyGstin ? `GSTIN: ${data.companyGstin}` : ""]
      .filter(Boolean)
      .join("  ·  ")
      .slice(0, 95),
    { x: MARGIN, y, size: 7.5, font, color: slate }
  );
  page.drawText(`Voucher No: ${data.refundNumber}`, { x: PAGE_W - 190, y, size: 8.5, font: fontBold, color: dark });
  y -= 12;
  page.drawText(`Date: ${data.processedAt.slice(0, 10)}`, { x: PAGE_W - 190, y, size: 8, font, color: slate });
  y -= 20;

  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: border });
  y -= 18;

  page.drawText("ISSUED TO", { x: MARGIN, y, size: 8, font: fontBold, color: slate });
  page.drawText("ADJUSTMENT REFERENCE", { x: 320, y, size: 8, font: fontBold, color: slate });
  y -= 13;
  page.drawText(`${data.customerName} (${data.customerCode || "—"})`, { x: MARGIN, y, size: 9.5, font: fontBold, color: navy });
  page.drawText(`Original Document: ${data.originalReference}`, { x: 320, y, size: 8.5, font: fontBold, color: dark });
  y -= 12;
  page.drawText((data.customerAddress || "").slice(0, 52), { x: MARGIN, y, size: 8, font, color: slate });
  page.drawText(`Settlement Mode: ${data.refundMode.replace(/_/g, " ")}`, { x: 320, y, size: 8.5, font, color: dark });
  y -= 12;
  if (data.customerGstin) {
    page.drawText(`GSTIN: ${data.customerGstin}`, { x: MARGIN, y, size: 8, font, color: dark });
  }
  if (data.paymentReference) {
    page.drawText(`Original Payment: ${data.paymentReference}`, { x: 320, y, size: 8, font, color: slate });
  }
  y -= 24;

  // Detail Box
  page.drawRectangle({ x: MARGIN, y: y - 20, width: PAGE_W - MARGIN * 2, height: 22, color: navy });
  page.drawText("Description / Reason", { x: MARGIN + 8, y: y - 13, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Type", { x: 350, y: y - 13, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Amount", { x: 465, y: y - 13, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  y -= 34;

  page.drawText(data.reason.slice(0, 62), { x: MARGIN + 8, y, size: 8.5, font, color: dark });
  page.drawText(data.refundType.replace(/_/g, " "), { x: 350, y, size: 8, font, color: slate });
  page.drawText(fmtRs(data.refundAmountPaise), { x: 465, y, size: 9, font: fontBold, color: rose });
  y -= 28;

  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: border });
  y -= 22;
  page.drawText("ADJUSTMENT AMOUNT", { x: MARGIN, y, size: 8, font: fontBold, color: rose });
  page.drawText(fmtRs(data.refundAmountPaise), { x: 445, y, size: 12, font: fontBold, color: rose });
  y -= 14;
  page.drawText(numberToIndianRupeesWords(Math.round(data.refundAmountPaise / 100)), { x: MARGIN, y, size: 8, font, color: slate });
  y -= 28;

  page.drawText(`Authorized Administrator: ${data.approvedByEmail || "cenexasystems@gmail.com"}`, {
    x: MARGIN,
    y,
    size: 8,
    font,
    color: slate,
  });

  return pdfDoc.save();
}
