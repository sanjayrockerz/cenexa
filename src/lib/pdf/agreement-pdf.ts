import { PDFDocument, rgb, type PDFPage, type PDFFont } from "pdf-lib";
import { drawCompanyBadgeOrLogo } from "./logo-helper";
import { sanitizePdfValue } from "./text";
import { embedCenexaPdfFonts } from "./fonts";

export interface AgreementPdfComponent {
  title: string;
  description?: string;
  model: string;
  frequency: string;
  amountPaise: number;
  unitRatePaise?: number;
  quantity: number;
  firstBillingDate?: string;
  dueTermsDays?: number;
  billingTrigger?: string;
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
  projectDescription?: string;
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
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(p / 100);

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
  rawData: AgreementPdfInput,
  logoBytes?: Uint8Array
): Promise<Uint8Array> {
  const data = sanitizePdfValue(rawData);
  const pdfDoc = await PDFDocument.create();
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;

  const { regular: font, bold: fontBold } = await embedCenexaPdfFonts(pdfDoc);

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

  page.drawText("SERVICE AGREEMENT", { x: PAGE_W - 210, y: y - 12, size: 14, font: fontBold, color: navy });
  page.drawText(`${data.agreementCode}  |  v${data.versionNumber} (${data.status})`, {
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
    .join("  |  ");
  if (compMeta) {
    page.drawText(compMeta, { x: MARGIN, y, size: 8, font, color: slate });
    y -= 12;
  }

  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: border });
  y -= 22;

  if (data.status === "DRAFT" && data.components.length === 0) {
    page.drawRectangle({ x: MARGIN, y: y - 22, width: PAGE_W - MARGIN * 2, height: 28, color: rgb(1, 0.95, 0.85) });
    page.drawText("INCOMPLETE DRAFT - no commercial components are saved", { x: MARGIN + 10, y: y - 12, size: 9, font: fontBold, color: navy });
    y -= 42;
  }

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

  const metaX = 300;
  const metaValueX = metaX + 90;
  const metaValueWidth = PAGE_W - MARGIN - metaValueX;
  let rightY = y;
  const metaRows: [string, string][] = [
    ["Agreement Title", data.name],
    ["Effective From", data.effectiveFrom],
    ["End Date", data.endDate || "Ongoing"],
    ["Payment Terms", `${data.paymentTermsDays} Days`],
    ["Renewal Type", data.renewalType],
    ["Division", data.businessDivision.replace(/_/g, " ")],
  ];
  if (data.projectName) {
    metaRows.push(["Linked Project", `${data.projectCode ? `${data.projectCode} ` : ""}${data.projectName}`]);
  }
  for (const [k, v] of metaRows) {
    page.drawText(k, { x: metaX, y: rightY, size: 8, font, color: slate });
    const valueLines = wrapText(v, fontBold, 8.2, metaValueWidth);
    valueLines.forEach((line, index) => page.drawText(line, { x: metaValueX, y: rightY - index * 10, size: 8.2, font: fontBold, color: dark }));
    rightY -= Math.max(13, valueLines.length * 10 + 3);
  }

  y = Math.min(leftY, rightY) - 14;

  if (data.projectDescription) {
    if (y < 125) { page = pdfDoc.addPage([PAGE_W, PAGE_H]); y = PAGE_H - 52; }
    page.drawText("PROJECT SCOPE", { x: MARGIN, y, size: 9, font: fontBold, color: navy });
    y -= 14;
    for (const line of wrapText(data.projectDescription, font, 8.5, PAGE_W - MARGIN * 2)) {
      if (y < 90) { page = pdfDoc.addPage([PAGE_W, PAGE_H]); y = PAGE_H - 55; }
      page.drawText(line, { x: MARGIN, y, size: 8.5, font, color: dark });
      y -= 12;
    }
    y -= 10;
  }

  // Components Table
  const drawTableHeader = (currPage: PDFPage, currY: number) => {
    currPage.drawRectangle({ x: MARGIN, y: currY - 18, width: PAGE_W - MARGIN * 2, height: 22, color: navy });
    currPage.drawText("SERVICE / DELIVERABLE", { x: MARGIN + 8, y: currY - 10, size: 7.5, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("FREQUENCY", { x: MARGIN + 290, y: currY - 10, size: 7.5, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("QTY", { x: MARGIN + 368, y: currY - 10, size: 7.5, font: fontBold, color: rgb(1, 1, 1) });
    currPage.drawText("AMOUNT", { x: PAGE_W - MARGIN - 58, y: currY - 10, size: 7.5, font: fontBold, color: rgb(1, 1, 1) });
    return currY - 28;
  };

  y = drawTableHeader(page, y);

  const totalsByFrequency = new Map<string, number>();
  for (const comp of data.components) {
    totalsByFrequency.set(comp.frequency, (totalsByFrequency.get(comp.frequency) || 0) + comp.amountPaise * comp.quantity);
    const titleLines = wrapText(comp.title, fontBold, 8.5, 220);
    const detail = [comp.description, `Unit rate ${fmtRs(comp.unitRatePaise ?? comp.amountPaise)} | ${comp.billingTrigger || comp.model}${comp.firstBillingDate ? ` | First bill ${comp.firstBillingDate}` : ""}${comp.billingCycleStart ? ` | ${comp.billingCycleStart}${comp.billingCycleEnd ? ` to ${comp.billingCycleEnd}` : ""}` : ""}${comp.dueTermsDays !== undefined ? ` | Due ${comp.dueTermsDays} days after bill` : ""}`].filter(Boolean).join(" | ");
    const detailLines = wrapText(detail, font, 7, 245);
    const rowH = Math.max(34, titleLines.length * 11 + detailLines.length * 9 + 8);
    if (y - rowH < 90) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - 50;
      y = drawTableHeader(page, y);
    }

    titleLines.forEach((ln, idx) => page.drawText(ln, { x: MARGIN + 8, y: y - 3 - idx * 11, size: 8.5, font: fontBold, color: dark }));
    const detailY = y - titleLines.length * 11 - 2;
    detailLines.forEach((ln, idx) => page.drawText(ln, { x: MARGIN + 8, y: detailY - idx * 9, size: 7, font, color: slate }));
    page.drawText(comp.frequency.replace(/_/g, " "), { x: MARGIN + 290, y: y - 4, size: 7.5, font, color: dark });
    page.drawText(String(comp.quantity), { x: MARGIN + 373, y: y - 4, size: 8, font, color: dark });
    const amount = fmtRs(comp.amountPaise * comp.quantity);
    page.drawText(amount, { x: PAGE_W - MARGIN - 8 - fontBold.widthOfTextAtSize(amount, 8.5), y: y - 4, size: 8.5, font: fontBold, color: dark });

    y -= rowH;
    page.drawLine({ start: { x: MARGIN, y: y + 4 }, end: { x: PAGE_W - MARGIN, y: y + 4 }, thickness: 0.5, color: border });
  }

  y -= 10;
  page.drawText("SCHEDULE SUMMARY", { x: MARGIN + 8, y, size: 8, font: fontBold, color: navy });
  y -= 14;
  for (const frequencyName of ["ONE_TIME", "WEEKLY", "MONTHLY", "YEARLY"]) {
    const total = totalsByFrequency.get(frequencyName);
    if (total === undefined) continue;
    if (y < 70) { page = pdfDoc.addPage([PAGE_W, PAGE_H]); y = PAGE_H - 60; }
    page.drawText(`${frequencyName.replace(/_/g, " ")} charges`, { x: MARGIN + 8, y, size: 8.5, font, color: dark });
    page.drawText(fmtRs(total), { x: PAGE_W - MARGIN - 85, y, size: 8.5, font: fontBold, color: navy });
    y -= 13;
  }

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
  for (const [index, footerPage] of pdfDoc.getPages().entries()) {
    footerPage.drawLine({ start: { x: MARGIN, y: 32 }, end: { x: PAGE_W - MARGIN, y: 32 }, thickness: 0.6, color: border });
    footerPage.drawText("Commercial schedule generated from saved agreement data. Signature status is not implied.", { x: MARGIN, y: 20, size: 7, font, color: slate });
    const pageLabel = `${index + 1} / ${pdfDoc.getPageCount()}`;
    footerPage.drawText(pageLabel, { x: PAGE_W - MARGIN - font.widthOfTextAtSize(pageLabel, 7), y: 20, size: 7, font, color: slate });
  }

  return pdfDoc.save();
}
