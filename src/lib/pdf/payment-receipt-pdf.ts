import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";
import { sanitizePdfValue } from "./text";
import { embedCenexaPdfFonts } from "./fonts";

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

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(paise / 100);
const text = (value: unknown) => String(value ?? "").trim();
const BLUE = rgb(18 / 255, 75 / 255, 255 / 255);
const NAVY = rgb(23 / 255, 33 / 255, 43 / 255);
const GREY = rgb(99 / 255, 109 / 255, 121 / 255);
const RULE = rgb(167 / 255, 176 / 255, 190 / 255);
const PALE = rgb(229 / 255, 237 / 255, 255 / 255);
const WHITE = rgb(1, 1, 1);

function wrap(value: string, font: PDFFont, size: number, max: number) {
  const result: string[] = [];
  let current = "";
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= max) current = candidate;
    else { if (current) result.push(current); current = word; }
  }
  if (current) result.push(current);
  return result.length ? result : [""];
}

function cell(page: PDFPage, x: number, top: number, width: number, height: number, value: string, font: PDFFont, size: number, color = NAVY, align: "left" | "right" = "left") {
  const lines = wrap(value, font, size, width - 14);
  const lineH = size + 2;
  const start = top - Math.max(8 + size, (height - lines.length * lineH) / 2 + size);
  lines.forEach((line, index) => {
    const lineW = font.widthOfTextAtSize(line, size);
    page.drawText(line, { x: align === "right" ? x + width - 7 - lineW : x + 7, y: start - index * lineH, size, font, color, maxWidth: width - 14 });
  });
}

function box(page: PDFPage, x: number, top: number, width: number, height: number, fill = WHITE) {
  page.drawRectangle({ x, y: top - height, width, height, color: fill, borderColor: RULE, borderWidth: 0.55 });
}

export async function generatePaymentReceiptPdf(raw: PaymentReceiptPdfInput, logoBytes?: Uint8Array) {
  const input = sanitizePdfValue(raw);
  if (!logoBytes?.length) throw new Error("The approved Cenexa logo is required to render a payment receipt.");
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const { regular, bold } = await embedCenexaPdfFonts(pdf);
  const png = logoBytes[0] === 0x89 && logoBytes[1] === 0x50 && logoBytes[2] === 0x4e && logoBytes[3] === 0x47;
  const jpg = logoBytes[0] === 0xff && logoBytes[1] === 0xd8;
  if (!png && !jpg) throw new Error("The approved Cenexa logo is not a supported image.");
  const image = png ? await pdf.embedPng(logoBytes) : await pdf.embedJpg(logoBytes);
  const scale = Math.min(132 / image.width, 45 / image.height);
  const logoW = image.width * scale;
  const logoH = image.height * scale;
  const left = 34;
  const right = PAGE_W - 34;
  const width = right - left;
  page.drawRectangle({ x: 22, y: 14, width: PAGE_W - 44, height: PAGE_H - 28, borderColor: rgb(0.91, 0.92, 0.94), borderWidth: 6 });
  page.drawRectangle({ x: left, y: 28, width, height: PAGE_H - 56, borderColor: RULE, borderWidth: 0.65 });

  const titleTop = PAGE_H - 38;
  box(page, left + 7, titleTop, width - 14, 27);
  const title = "PAYMENT RECEIPT";
  page.drawText(title, { x: left + 7 + (width - 14 - bold.widthOfTextAtSize(title, 12)) / 2, y: titleTop - 18, size: 12, font: bold, color: BLUE });
  page.drawText("ORIGINAL FOR RECIPIENT", { x: right - 119, y: titleTop - 17, size: 6.8, font: regular, color: GREY });

  const headerTop = titleTop - 27;
  const companyW = 294;
  const metaW = width - 14 - companyW;
  box(page, left + 7, headerTop, companyW, 92);
  box(page, left + 7 + companyW, headerTop, metaW, 92);
  page.drawImage(image, { x: left + 16, y: headerTop - 13 - logoH, width: logoW, height: logoH });
  const detailX = left + 16 + logoW + 10;
  const detailW = companyW - logoW - 34;
  const companyName = text(input.legalName || input.companyName);
  const companyRows = [companyName, text(input.companyGstin) ? `GSTIN: ${text(input.companyGstin)}` : "", text(input.companyAddress), text(input.companyPhone) ? `Mobile: ${text(input.companyPhone)}` : "", text(input.companyEmail) ? `Email: ${text(input.companyEmail)}` : ""].filter(Boolean);
  let cy = headerTop - 14;
  companyRows.forEach((line, rowIndex) => {
    const size = rowIndex === 0 ? 10.5 : 7.1;
    wrap(line, rowIndex === 0 ? bold : regular, size, detailW).forEach((part) => {
      if (cy > headerTop - 88) {
        page.drawText(part, { x: detailX, y: cy - size, size, font: rowIndex === 0 ? bold : regular, color: rowIndex === 0 ? NAVY : GREY, maxWidth: detailW });
        cy -= size + 2;
      }
    });
  });
  const mx = left + 7 + companyW;
  const metaRows: [string, string][] = [["Receipt #", text(input.paymentNumber)], ["Payment Date", text(input.paymentDate)], ["Payment Method", text(input.paymentMode).replaceAll("_", " ")], ["Related Invoice", text(input.linkedDocument) || "Not linked"]];
  metaRows.forEach(([label, value], index) => {
    const rowTop = headerTop - index * 23;
    if (index) page.drawLine({ start: { x: mx, y: rowTop }, end: { x: right - 7, y: rowTop }, color: RULE, thickness: 0.4 });
    cell(page, mx, rowTop, metaW, 23, `${label}: ${value}`, bold, 7.1);
  });

  const customerTop = headerTop - 92;
  const customerH = 54;
  box(page, left + 7, customerTop, width - 14, customerH);
  page.drawText("RECEIVED FROM", { x: left + 16, y: customerTop - 15, size: 7.2, font: bold, color: GREY });
  page.drawText(text(input.customerName), { x: left + 16, y: customerTop - 32, size: 10.5, font: bold, color: NAVY });
  if (input.customerCode) page.drawText(`Customer code: ${text(input.customerCode)}`, { x: right - 7 - regular.widthOfTextAtSize(`Customer code: ${text(input.customerCode)}`, 7), y: customerTop - 32, size: 7, font: regular, color: GREY });

  const amountTop = customerTop - customerH;
  const amountH = 74;
  box(page, left + 7, amountTop, width - 14, amountH, PALE);
  page.drawText("AMOUNT RECEIVED", { x: left + 17, y: amountTop - 24, size: 7.5, font: bold, color: GREY });
  page.drawText(money(input.amountPaise), { x: left + 17, y: amountTop - 55, size: 20, font: bold, color: NAVY });

  let y = amountTop - amountH;
  const rows: [string, string][] = [
    ["Receipt reference", text(input.paymentNumber)],
    ["Payment method", text(input.paymentMode).replaceAll("_", " ")],
    ["Transaction reference / note", text(input.referenceNote) || "Not provided"],
    ["Allocation", text(input.allocationLabel).replaceAll("_", " ")],
  ];
  if (input.remainingBalancePaise !== undefined) rows.push(["Remaining linked balance", money(input.remainingBalancePaise)]);
  if (input.linkedDocument) rows.push(["Related invoice", text(input.linkedDocument)]);
  const rowH = 24;
  rows.forEach(([label, value]) => {
    box(page, left + 7, y, width - 14, rowH);
    page.drawText(label, { x: left + 15, y: y - 15, size: 7.6, font: regular, color: GREY });
    const valueW = bold.widthOfTextAtSize(value, 8);
    page.drawText(value, { x: right - 15 - valueW, y: y - 15, size: 8, font: bold, color: NAVY });
    y -= rowH;
  });

  const wordsTop = y;
  box(page, left + 7, wordsTop, width - 14, 30);
  const words = `INR ${numberToIndianRupeesWords(input.amountPaise / 100)}`;
  cell(page, left + 7, wordsTop, width - 14, 30, `Amount in words: ${words}`, regular, 7.3);
  y = wordsTop - 30;
  const lowerH = 76;
  const lowerW = (width - 14) * 0.58;
  box(page, left + 7, y, lowerW, lowerH);
  box(page, left + 7 + lowerW, y, width - 14 - lowerW, lowerH);
  page.drawText("Payment details", { x: left + 15, y: y - 15, size: 7.7, font: bold, color: NAVY });
  const method = text(input.paymentMode).replaceAll("_", " ");
  page.drawText(`Received by: ${method}`, { x: left + 15, y: y - 29, size: 7, font: regular, color: GREY });
  if (input.referenceNote) page.drawText(`Reference: ${text(input.referenceNote)}`, { x: left + 15, y: y - 42, size: 7, font: regular, color: GREY, maxWidth: lowerW - 30 });
  page.drawText(`For ${companyName}`, { x: left + 7 + lowerW + 8, y: y - 16, size: 7.2, font: bold, color: NAVY, maxWidth: width - 14 - lowerW - 16 });
  page.drawText("Authorised Signatory", { x: left + 7 + lowerW + 8, y: y - lowerH + 13, size: 7, font: regular, color: GREY });
  page.drawLine({ start: { x: left + 8, y: 48 }, end: { x: right - 8, y: 48 }, color: RULE, thickness: 0.45 });
  page.drawText("This receipt confirms a recorded payment only.", { x: left + 8, y: 34, size: 7.2, font: regular, color: GREY });
  page.drawText(text(input.companyName).toUpperCase(), { x: right - 125, y: 34, size: 6.5, font: bold, color: GREY, maxWidth: 115 });
  return pdf.save();
}
