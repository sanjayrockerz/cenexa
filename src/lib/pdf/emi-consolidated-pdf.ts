import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export interface ConsolidatedEmiStatementInput {
  emiNumber: string;
  customerName: string;
  customerCode?: string;
  customerPhone?: string;
  customerAddress?: string;
  companyName: string;
  companyEmail?: string;
  companyPhone?: string;
  totalPrincipalPaise: number;
  downPaymentPaise: number;
  chargePaise: number;
  totalPayablePaise: number;
  status: string;
  instalments: {
    instalmentNumber: number;
    dueDate: string;
    amountPaise: number;
    status: string;
    paidDate?: string;
    invoiceNumber?: string;
  }[];
}

const fmtRs = (p: number) => `Rs. ${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function generateConsolidatedEmiPdf(data: ConsolidatedEmiStatementInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(11 / 255, 31 / 255, 64 / 255);
  const blue = rgb(18 / 255, 75 / 255, 255 / 255);
  const slate = rgb(100 / 255, 116 / 255, 139 / 255);
  const dark = rgb(30 / 255, 41 / 255, 59 / 255);
  const border = rgb(226 / 255, 232 / 255, 240 / 255);

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 50;

  page.drawText(data.companyName.toUpperCase(), { x: MARGIN, y, size: 13, font: fontBold, color: navy });
  page.drawText("EMI SETTLEMENT STATEMENT", { x: PAGE_W - 235, y, size: 13, font: fontBold, color: blue });
  y -= 14;
  page.drawText([data.companyEmail, data.companyPhone].filter(Boolean).join("  ·  "), { x: MARGIN, y, size: 8, font, color: slate });
  page.drawText(`Plan: ${data.emiNumber}  |  Status: ${data.status}`, { x: PAGE_W - 235, y, size: 8.5, font: fontBold, color: dark });
  y -= 18;
  page.drawText("Non-duplicate settlement statement summarizing down payment and collected EMI instalments.", {
    x: MARGIN,
    y,
    size: 7.5,
    font,
    color: slate,
  });
  y -= 20;

  // Customer & Summary Box
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: border });
  y -= 16;
  page.drawText("CUSTOMER DETAILS", { x: MARGIN, y, size: 8, font: fontBold, color: slate });
  page.drawText("PLAN SUMMARY", { x: 330, y, size: 8, font: fontBold, color: slate });
  y -= 13;
  page.drawText(`${data.customerName} (${data.customerCode || "—"})`, { x: MARGIN, y, size: 9.5, font: fontBold, color: navy });
  page.drawText(`Original Agreement: ${fmtRs(data.totalPrincipalPaise)}`, { x: 330, y, size: 8.5, font, color: dark });
  y -= 12;
  page.drawText(data.customerPhone || "", { x: MARGIN, y, size: 8, font, color: slate });
  page.drawText(`Down Payment: ${fmtRs(data.downPaymentPaise)}`, { x: 330, y, size: 8.5, font, color: dark });
  y -= 12;
  page.drawText((data.customerAddress || "").slice(0, 52), { x: MARGIN, y, size: 8, font, color: slate });
  page.drawText(`EMI Charges: ${fmtRs(data.chargePaise)}`, { x: 330, y, size: 8.5, font, color: dark });
  y -= 18;

  // Table Header
  const drawHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 18, width: PAGE_W - MARGIN * 2, height: 22, color: navy });
    page.drawText("#", { x: MARGIN + 8, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Due Date", { x: MARGIN + 40, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Invoice No.", { x: MARGIN + 130, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Paid Date", { x: MARGIN + 250, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Status", { x: MARGIN + 340, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Amount", { x: MARGIN + 430, y: y - 11, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    y -= 26;
  };
  drawHeader();

  for (const inst of data.instalments) {
    if (y < 90) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 50;
      drawHeader();
    }
    page.drawText(`#${inst.instalmentNumber}`, { x: MARGIN + 8, y: y - 6, size: 8.5, font, color: dark });
    page.drawText(inst.dueDate, { x: MARGIN + 40, y: y - 6, size: 8.5, font, color: dark });
    page.drawText(inst.invoiceNumber || "—", { x: MARGIN + 130, y: y - 6, size: 8.5, font, color: navy });
    page.drawText(inst.paidDate || "—", { x: MARGIN + 250, y: y - 6, size: 8.5, font, color: slate });
    page.drawText(inst.status, { x: MARGIN + 340, y: y - 6, size: 8, font: fontBold, color: dark });
    page.drawText(fmtRs(inst.amountPaise), { x: MARGIN + 430, y: y - 6, size: 8.5, font: fontBold, color: navy });
    y -= 20;
  }

  y -= 10;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: border });
  y -= 18;
  const paidInstSum = data.instalments.filter((i) => i.status === "PAID").reduce((s, i) => s + i.amountPaise, 0);
  const totalReceived = data.downPaymentPaise + paidInstSum;
  const remaining = Math.max(0, data.totalPrincipalPaise + data.chargePaise - totalReceived);
  page.drawText(`Total Received (Down Payment + Instalments): ${fmtRs(totalReceived)}`, { x: MARGIN, y, size: 9.5, font: fontBold, color: navy });
  y -= 14;
  page.drawText(`Remaining Balance: ${fmtRs(remaining)}`, { x: MARGIN, y, size: 9, font: fontBold, color: remaining === 0 ? rgb(5 / 255, 150 / 255, 105 / 255) : dark });

  return pdfDoc.save();
}
