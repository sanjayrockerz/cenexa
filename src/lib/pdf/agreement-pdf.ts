import { PDFDocument, rgb, StandardFonts, type PDFPage, type PDFFont } from "pdf-lib";
import { drawCompanyBadgeOrLogo } from "./logo-helper";

export interface AgreementPdfComponent {
  title: string;
  model: string;
  frequency: string;
  amountPaise: number;
  billingCycleStart?: string;
  billingCycleEnd?: string;
  division: string;
}

export interface AgreementPdfInput {
  agreementCode: string;
  versionNumber: number;
  name: string;
  status: string;
  businessDivision: string;
  effectiveFrom: string;
  endDate?: string;
  paymentTermsDays: number;
  renewalType: string;
  projectName?: string;
  projectCode?: string;
  companyName: string;
  legalName?: string;
  companyAddress?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyGstin?: string;
  customerName: string;
  customerCode?: string;
  customerContact?: string;
  customerAddress?: string;
  customerGstin?: string;
  components: AgreementPdfComponent[];
  notes?: string;
}

const fmtRs = (p: number) =>
  `Rs. ${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function wrapText(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const words = (text || "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(cand, size) <= maxW) {
      cur = cand;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

export async function generateAgreementPdf(
  data: AgreementPdfInput,
  logoBytes?: Uint8Array
): Promise<Uint8Array> {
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

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 50;

  await drawCompanyBadgeOrLogo(pdfDoc, page, {
    x: MARGIN,
    yTop: y,
    size: 26,
    companyName: data.companyName,
    logoBytes,
    badgeColor: blue,
    fontBold,
  });

  page.drawText(data.companyName.toUpperCase(), { x: MARGIN + 34, y: y - 12, size: 13, font: fontBold, color: navy });
  page.drawText(data.legalName || data.companyName, { x: MARGIN + 34, y: y - 23, size: 7.5, font, color: slate });

  page.drawText("COMMERCIAL SCHEDULE", { x: PAGE_W - 210, y: y - 12, size: 14, font: fontBold, color: navy });
  page.drawText(`${data.agreementCode}  ·  v${data.versionNumber} (${data.status})`, {
    x: PAGE_W - 210,
    y: y - 24,
    size: 8.5,
    font: fontBold,
    color: slate,
  });

  y -= 42;
  if (data.companyAddress) {
    page.drawText(data.companyAddress, { x: MARGIN, y, size: 8, font, color: slate });
    y -= 11;
  }
  const compMeta = [
    data.companyEmail,
    data.companyPhone,
    data.companyGstin ? `GSTIN: ${data.companyGstin}` : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  if (compMeta) {
    page.drawText(compMeta, { x: MARGIN, y, size: 8, font, color: slate });
    y -= 12;
  }

  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: border });
  y -= 22;

  // Customer & Agreement Details
  page.drawText("CLIENT / COUNTERPARTY", { x: MARGIN, y, size: 8, font: fontBold, color: slate });
  page.drawText(data.customerName, { x: MARGIN, y: y - 14, size: 11.5, font: fontBold, color: navy });
  let leftY = y - 27;
  if (data.customerCode) {
    page.drawText(`Code: ${data.customerCode}`, { x: MARGIN, y: leftY, size: 8.5, font, color: dark });
    leftY -= 12;
  }
  if (data.customerContact) {
    page.drawText(`Attn: ${data.customerContact}`, { x: MARGIN, y: leftY, size: 8.5, font, color: dark });
    leftY -= 12;
  }
  if (data.customerAddress) {
    for (const ln of wrapText(data.customerAddress, font, 8.5, 250)) {
      page.drawText(ln, { x: MARGIN, y: leftY, size: 8.5, font, color: slate });
      leftY -= 11;
    }
  }
  if (data.customerGstin) {
    page.drawText(`GSTIN: ${data.customerGstin}`, { x: MARGIN, y: leftY, size: 8.5, font, color: dark });
    leftY -= 12;
  }

  const metaX = PAGE_W - 210;
  let rightY = y;
  const metaRows: [string, string][] = [
    ["Agreement Title", data.name.slice(0, 28)],
    ["Effective From", data.effectiveFrom],
    ["End Date", data.endDate || "Ongoing"],
    ["Payment Terms", `${data.paymentTermsDays} Days`],
    ["Renewal Type", data.renewalType],
    ["Division", data.businessDivision.replace(/_/g, " ")],
  ];
  if (data.projectName) {
    metaRows.push(["Linked Project", `${data.projectCode ? `${data.projectCode} ` : ""}${data.projectName}`.slice(0, 26)]);
  }
  for (const [k, v] of metaRows) {
    page.drawText(k, { x: metaX, y: rightY, size: 8, font, color: slate });
    page.drawText(v, { x: metaX + 82, y: rightY, size: 8.5, font: fontBold, color: dark });
    rightY -= 13;
  }

  y = Math.min(leftY, rightY) - 14;

  // Components Table
  const drawTableHeader = (currPage: PDFPage, currY: number) => {
    currPage.drawRectangle({ x: MARGIN, y: currY - 18, width: PAGE_W - MARGIN * 2, height: 22, color: navy });
    currPage.drawText("Service / Component", { x: MARGIN + 8, y: currY - 10, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("Model", { x: MARGIN + 190, y: currY - 10, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("Frequency", { x: MARGIN + 260, y: currY - 10, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("Period", { x: MARGIN + 325, y: currY - 10, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("Amount", { x: PAGE_W - MARGIN - 65, y: currY - 10, size: 8, font: fontBold, color: rgb(1, 1, 1) });
    return currY - 28;
  };

  y = drawTableHeader(page, y);

  let totalSchedulePaise = 0;
  for (const comp of data.components) {
    totalSchedulePaise += comp.amountPaise;
    const titleLines = wrapText(comp.title, fontBold, 8.5, 175);
    const rowH = Math.max(22, titleLines.length * 11 + 8);
    if (y - rowH < 90) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 50;
      y = drawTableHeader(page, y);
    }

    titleLines.forEach((ln, idx) => {
      page.drawText(ln, { x: MARGIN + 8, y: y - 4 - idx * 11, size: 8.5, font: fontBold, color: dark });
    });
    page.drawText(comp.model.replace(/_/g, " ").slice(0, 12), { x: MARGIN + 190, y: y - 4, size: 8, font, color: slate });
    page.drawText(comp.frequency, { x: MARGIN + 260, y: y - 4, size: 8, font, color: dark });
    const periodLabel = comp.billingCycleStart
      ? `${comp.billingCycleStart}${comp.billingCycleEnd ? ` to ${comp.billingCycleEnd}` : ""}`
      : "As scheduled";
    page.drawText(periodLabel.slice(0, 24), { x: MARGIN + 325, y: y - 4, size: 7.5, font, color: slate });
    page.drawText(fmtRs(comp.amountPaise), { x: PAGE_W - MARGIN - 75, y: y - 4, size: 8.5, font: fontBold, color: dark });

    y -= rowH;
    page.drawLine({ start: { x: MARGIN, y: y + 4 }, end: { x: PAGE_W - MARGIN, y: y + 4 }, thickness: 0.5, color: border });
  }

  y -= 10;
  page.drawText(`Total Configured Component Value: ${fmtRs(totalSchedulePaise)}`, {
    x: PAGE_W - MARGIN - 230,
    y,
    size: 9.5,
    font: fontBold,
    color: navy,
  });

  if (data.notes) {
    y -= 24;
    page.drawText("Approved Schedule Notes:", { x: MARGIN, y, size: 8.5, font: fontBold, color: navy });
    y -= 12;
    for (const ln of wrapText(data.notes, font, 8, PAGE_W - MARGIN * 2)) {
      page.drawText(ln, { x: MARGIN, y, size: 8, font, color: dark });
      y -= 11;
    }
  }

  y -= 20;
  page.drawText(
    "System-generated Commercial Schedule from authoritative agreement records. Execution/signatures are governed by approved client terms.",
    { x: MARGIN, y: Math.max(40, y), size: 7.5, font, color: slate }
  );

  return pdfDoc.save();
}
