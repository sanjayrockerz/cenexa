import { PDFDocument, rgb, type PDFPage, type PDFFont } from "pdf-lib";
import { InvoiceEntity } from "@/types/admin";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";
import { drawCompanyBadgeOrLogo } from "./logo-helper";
import { sanitizePdfValue } from "./text";
import { embedCenexaPdfFonts } from "./fonts";

interface SnapshotInvoice extends InvoiceEntity {
  projectReference?: string;
  agreementReference?: string;
  advanceAppliedPaise?: number;
  companySnapshot?: {
    companyName?: string;
    legalName?: string;
    address?: string;
    email?: string;
    phone?: string;
    gstin?: string;
    bankName?: string;
    accountNumber?: string;
    bankAccountHolder?: string;
    ifscCode?: string;
    upiId?: string;
  };
  customerSnapshot?: {
    code?: string;
    companyName?: string;
    contactPerson?: string;
    phone?: string;
    email?: string;
    billingAddress?: string;
    gstin?: string;
  };
}

function fmtRs(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(paise / 100);
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = String(text || "").split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length > 0 ? lines : [""];
}

export async function generateInvoicePdf(
  rawInvoice: InvoiceEntity & { projectReference?: string; agreementReference?: string },
  logoBytes?: Uint8Array
): Promise<Uint8Array> {
  const invoice = sanitizePdfValue(rawInvoice) as SnapshotInvoice;
  const pdfDoc = await PDFDocument.create();
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;

  const { regular: font, bold: fontBold } = await embedCenexaPdfFonts(pdfDoc);

  const navy = rgb(11 / 255, 31 / 255, 64 / 255);
  const blue = rgb(18 / 255, 75 / 255, 255 / 255);
  const lightBlueBg = rgb(238 / 255, 244 / 255, 255 / 255);
  const slateText = rgb(100 / 255, 116 / 255, 139 / 255);
  const darkText = rgb(30 / 255, 41 / 255, 59 / 255);
  const lineBorder = rgb(226 / 255, 232 / 255, 240 / 255);

  const comp = invoice.companySnapshot || {};
  const cus = invoice.customerSnapshot || {};
  const companyName = comp.companyName || "CENEXA SYSTEMS";
  const companyAddress = comp.address || "Configured in Agency Settings";
  const companyMeta = [comp.email, comp.phone, comp.gstin ? `GSTIN: ${comp.gstin}` : ""]
    .filter(Boolean)
    .join("  ·  ");

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 50;

  // Header
  await drawCompanyBadgeOrLogo(pdfDoc, page, {
    x: MARGIN,
    yTop: y,
    size: 24,
    companyName,
    logoBytes,
    badgeColor: blue,
    fontBold,
  });
  page.drawText(companyName.toUpperCase(), { x: MARGIN + 32, y: y - 13, size: 13, font: fontBold, color: navy });
  page.drawText(comp.legalName || "Agency Operations", { x: MARGIN + 32, y: y - 23, size: 7, font: fontBold, color: slateText });

  const documentTitle = invoice.status === "DRAFT"
    ? "DRAFT INVOICE"
    : invoice.invoiceType === "ADVANCE_INVOICE"
      ? "ADVANCE INVOICE"
      : invoice.invoiceType === "CREDIT"
        ? "CREDIT INVOICE"
        : invoice.gstEnabled ? "TAX INVOICE" : "INVOICE";
  page.drawText(documentTitle, {
    x: PAGE_W - 190,
    y: y - 12,
    size: 19,
    font: fontBold,
    color: navy,
  });
  page.drawText(invoice.invoiceType.replace(/_/g, " "), {
    x: PAGE_W - 190,
    y: y - 24,
    size: 8.5,
    font: fontBold,
    color: slateText,
  });

  y -= 44;
  page.drawText(companyAddress, { x: MARGIN, y, size: 8, font, color: slateText });
  if (companyMeta) {
    y -= 11;
    page.drawText(companyMeta, { x: MARGIN, y, size: 8, font, color: slateText });
  }

  y -= 14;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: lineBorder });
  y -= 24;

  // Bill To & Meta
  page.drawText("BILL TO", { x: MARGIN, y, size: 8, font: fontBold, color: slateText });
  page.drawText(cus.companyName || invoice.customerName || "Customer", { x: MARGIN, y: y - 14, size: 12, font: fontBold, color: navy });
  let leftY = y - 27;
  if (cus.code) {
    page.drawText(`Customer Code: ${cus.code}`, { x: MARGIN, y: leftY, size: 8.5, font, color: slateText });
    leftY -= 11;
  }
  if (cus.billingAddress) {
    for (const ln of wrapText(cus.billingAddress, font, 8.5, 250)) {
      page.drawText(ln, { x: MARGIN, y: leftY, size: 8.5, font, color: darkText });
      leftY -= 11;
    }
  }
  if (cus.gstin || invoice.customerGstin) {
    page.drawText(`GSTIN: ${cus.gstin || invoice.customerGstin}`, { x: MARGIN, y: leftY, size: 8.5, font: fontBold, color: darkText });
    leftY -= 11;
  }

  const metaX = PAGE_W - 210;
  const valX = PAGE_W - 115;
  const metaRows: [string, string][] = [
    ["Invoice number", invoice.invoiceNumber],
    ["Invoice date", invoice.issueDate],
    ["Due date", invoice.dueDate],
    ["Status", invoice.status],
  ];
  if (invoice.projectReference) metaRows.push(["Project", invoice.projectReference]);
  if (invoice.agreementReference) metaRows.push(["Agreement", invoice.agreementReference]);
  let rightY = y;
  for (const [k, v] of metaRows) {
    page.drawText(k, { x: metaX, y: rightY, size: 8.5, font, color: slateText });
    page.drawText(v, { x: valX, y: rightY, size: 8.5, font: fontBold, color: navy });
    rightY -= 14;
  }

  y = Math.min(leftY, rightY) - 18;

  const drawTableHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 22, width: PAGE_W - MARGIN * 2, height: 22, color: navy });
    page.drawText("Description", { x: MARGIN + 8, y: y - 15, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Timeline", { x: 270, y: y - 15, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Qty", { x: 345, y: y - 15, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Rate", { x: 390, y: y - 15, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText("Amount", { x: 475, y: y - 15, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    y -= 28;
  };

  drawTableHeader();

  for (let idx = 0; idx < invoice.items.length; idx++) {
    const item = invoice.items[idx];
    const periodLabel = item.startDate
      ? item.endDate
        ? ` [${item.startDate} to ${item.endDate}]`
        : ` [From ${item.startDate}]`
      : "";
    const discLabel = item.discountPaise && item.discountPaise > 0 ? ` (-${fmtRs(item.discountPaise)} disc.)` : "";
    const descLines = wrapText(`${item.description}${periodLabel}${discLabel}`, font, 8.5, 215);
    const rowHeight = Math.max(20, descLines.length * 11 + 8);

    if (y - rowHeight < 90) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 50;
      page.drawText(`${companyName} — ${invoice.invoiceNumber} (cont.)`, {
        x: MARGIN,
        y,
        size: 8.5,
        font: fontBold,
        color: slateText,
      });
      y -= 16;
      drawTableHeader();
    }

    if (idx % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowHeight + 6,
        width: PAGE_W - MARGIN * 2,
        height: rowHeight,
        color: rgb(248 / 255, 250 / 255, 252 / 255),
      });
    }

    let lineY = y - 6;
    for (const dl of descLines) {
      page.drawText(dl, { x: MARGIN + 8, y: lineY, size: 8.5, font, color: darkText });
      lineY -= 11;
    }

    page.drawText(item.billingTimeline.replace("_", " "), { x: 270, y: y - 6, size: 8, font, color: slateText });
    page.drawText(String(item.quantity), { x: 345, y: y - 6, size: 8.5, font, color: darkText });
    page.drawText(fmtRs(item.ratePaise), { x: 390, y: y - 6, size: 8.5, font, color: darkText });
    page.drawText(fmtRs(item.amountPaise), { x: 475, y: y - 6, size: 8.5, font: fontBold, color: navy });

    y -= rowHeight;
  }

  if (y < 210) {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - 60;
  }

  y -= 14;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.75, color: lineBorder });
  y -= 18;

  // Totals block
  const sumX = 365;
  const amtX = 475;
  const summaryRows: [string, string, boolean?][] = [
    ["Subtotal", fmtRs(invoice.subtotalPaise)],
    ["Discount", fmtRs(invoice.discountPaise || 0)],
  ];
  if (invoice.gstEnabled) {
    if (invoice.gstType === "INTER_STATE") {
      summaryRows.push([`IGST (${invoice.gstRatePercent ?? 18}%)`, fmtRs(invoice.igstPaise || 0)]);
    } else {
      const half = ((invoice.gstRatePercent ?? 18) / 2).toFixed(1);
      summaryRows.push([`CGST (${half}%)`, fmtRs(invoice.cgstPaise || 0)]);
      summaryRows.push([`SGST (${half}%)`, fmtRs(invoice.sgstPaise || 0)]);
    }
  } else {
    summaryRows.push(["GST", "Not applied"]);
  }
  summaryRows.push(["Invoice Total", fmtRs(invoice.totalPaise), true]);
  if ((invoice.advanceAppliedPaise || 0) > 0) {
    summaryRows.push(["Advance Applied", fmtRs(invoice.advanceAppliedPaise || 0)]);
  }
  summaryRows.push(["Amount Paid", fmtRs(invoice.paidPaise || 0)]);

  for (const [label, val, bold] of summaryRows) {
    page.drawText(label, { x: sumX, y, size: 8.5, font: bold ? fontBold : font, color: bold ? navy : slateText });
    page.drawText(val, { x: amtX, y, size: 8.5, font: bold ? fontBold : font, color: navy });
    y -= 15;
  }

  y -= 6;
  page.drawRectangle({ x: MARGIN, y: y - 34, width: PAGE_W - MARGIN * 2, height: 38, color: lightBlueBg });
  page.drawText("BALANCE PAYABLE", { x: MARGIN + 12, y: y - 10, size: 8, font: fontBold, color: blue });
  page.drawText(numberToIndianRupeesWords(Math.round(invoice.balancePaise / 100)), {
    x: MARGIN + 12,
    y: y - 24,
    size: 8,
    font,
    color: slateText,
  });
  page.drawText(fmtRs(invoice.balancePaise), { x: 435, y: y - 18, size: 13, font: fontBold, color: blue });

  y -= 56;
  const hasBankDetails = Boolean(comp.bankName || comp.accountNumber || comp.ifscCode || comp.upiId);
  if (hasBankDetails) {
    page.drawText("Payment Information", { x: MARGIN, y, size: 9, font: fontBold, color: navy });
    y -= 13;
  }
  if (comp.bankName || comp.accountNumber || comp.ifscCode) {
    page.drawText(
      `${comp.bankAccountHolder ? `Account holder: ${comp.bankAccountHolder}  |  ` : ""}Bank: ${comp.bankName || "—"}  |  A/C: ${comp.accountNumber || "—"}  |  IFSC: ${comp.ifscCode || "—"}`,
      { x: MARGIN, y, size: 8, font, color: darkText }
    );
    y -= 12;
  }
  if (comp.upiId) {
    page.drawText(`UPI ID: ${comp.upiId}`, { x: MARGIN, y, size: 8, font, color: darkText });
    y -= 12;
  }
  const approvedTerms = invoice.termsAndConditions || invoice.paymentTerms || invoice.notes;
  if (approvedTerms) {
    y -= 6;
    page.drawText("Notes & Terms", { x: MARGIN, y, size: 9, font: fontBold, color: navy });
    y -= 12;
    for (const nl of wrapText(approvedTerms, font, 8, PAGE_W - MARGIN * 2)) {
      page.drawText(nl, { x: MARGIN, y, size: 8, font, color: slateText });
      y -= 11;
    }
  }

  return pdfDoc.save();
}
