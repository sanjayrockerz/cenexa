import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { InvoiceEntity } from "@/types/admin";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";
import { sanitizePdfValue } from "./text";

type InvoicePdfInput = InvoiceEntity & {
  projectReference?: string;
  agreementReference?: string;
  companySnapshot?: Record<string, unknown>;
  customerSnapshot?: Record<string, unknown>;
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const OUTER = 28;
const NAVY = rgb(23 / 255, 33 / 255, 43 / 255);
const GREY = rgb(99 / 255, 109 / 255, 121 / 255);
const RULE = rgb(167 / 255, 176 / 255, 190 / 255);
const WHITE = rgb(1, 1, 1);

function textValue(value: unknown): string {
  return String(value ?? "").trim();
}

function money(paise: number): string {
  return `Rs. ${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(raw: string): string {
  if (!raw) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!match) return raw;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (font.widthOfTextAtSize(word, size) > width) {
      if (line) lines.push(line);
      let remaining = word;
      while (font.widthOfTextAtSize(remaining, size) > width) {
        let splitAt = 1;
        while (splitAt < remaining.length && font.widthOfTextAtSize(remaining.slice(0, splitAt + 1), size) <= width) splitAt += 1;
        lines.push(remaining.slice(0, splitAt));
        remaining = remaining.slice(splitAt);
      }
      line = remaining;
      continue;
    }
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= width) line = candidate;
    else { if (line) lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function drawCell(page: PDFPage, x: number, top: number, width: number, height: number, font: PDFFont, size: number, text: string, options: { bold?: boolean; color?: typeof NAVY; align?: "left" | "center" | "right"; padding?: number } = {}) {
  const pad = options.padding ?? 7;
  const lines = wrap(text, font, size, Math.max(2, width - pad * 2));
  const lineHeight = size + 2.5;
  const blockHeight = lines.length * lineHeight;
  const start = top - Math.max(pad + size, (height - blockHeight) / 2 + size);
  lines.forEach((line, index) => {
    const lineWidth = font.widthOfTextAtSize(line, size);
    const drawX = options.align === "right" ? x + width - pad - lineWidth : options.align === "center" ? x + (width - lineWidth) / 2 : x + pad;
    page.drawText(line, { x: drawX, y: start - index * lineHeight, size, font, color: options.color ?? NAVY, maxWidth: width - pad * 2 });
  });
}

function rect(page: PDFPage, x: number, top: number, width: number, height: number, fill?: typeof NAVY, border = RULE) {
  page.drawRectangle({ x, y: top - height, width, height, ...(fill ? { color: fill } : {}), borderColor: border, borderWidth: 0.55 });
}

function stateNameFromGstin(gstin: string): string {
  const code = gstin.slice(0, 2);
  const states: Record<string, string> = {
    "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
  };
  return states[code] ? `${code} - ${states[code]}` : "";
}

export async function generateInvoicePdf(raw: InvoicePdfInput, logoBytes?: Uint8Array): Promise<Uint8Array> {
  const invoice = sanitizePdfValue(raw) as InvoicePdfInput;
  if (!logoBytes?.length) throw new Error("The approved Cenexa logo is required to render an invoice.");
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(logoBytes);
  const logoScale = Math.min(150 / logo.width, 48 / logo.height);
  const logoWidth = logo.width * logoScale;
  const logoHeight = logo.height * logoScale;

  const company = invoice.companySnapshot ?? {};
  const customer = invoice.customerSnapshot ?? {};
  const companyName = textValue(company.legalName || company.companyName);
  const customerName = textValue(customer.companyName || invoice.customerName);
  if (!companyName || !customerName) throw new Error("Invoice company and customer snapshots are required.");
  const address = textValue(company.address);
  const customerAddress = textValue(customer.billingAddress);
  const gstin = textValue(customer.gstin || invoice.customerGstin);
  const supply = stateNameFromGstin(gstin);
  const isDraft = invoice.status === "DRAFT";
  const title = invoice.invoiceType === "ADVANCE_INVOICE" ? "ADVANCE INVOICE" : isDraft ? "DRAFT TAX INVOICE" : "TAX INVOICE";
  const x = OUTER;
  const width = PAGE_W - OUTER * 2;
  const right = x + width;
  const companyW = 310;
  const metaW = width - companyW;
  const col = [26, 282, 85, 42, 90];
  const tableBottom = 150;
  const pages: PDFPage[] = [];
  const brandName = textValue(company?.companyName) || "Cenexa Systems";

  const drawOuter = (page: PDFPage) => {
    page.drawRectangle({ x: OUTER - 5, y: 14, width: PAGE_W - (OUTER - 5) * 2, height: PAGE_H - 28, borderColor: rgb(0.91, 0.92, 0.94), borderWidth: 6 });
    page.drawRectangle({ x, y: 28, width, height: PAGE_H - 56, borderColor: RULE, borderWidth: 0.65 });
  };
  const drawFooter = (page: PDFPage, pageNumber: number, totalPages: number) => {
    page.drawLine({ start: { x: x + 8, y: 48 }, end: { x: right - 8, y: 48 }, color: RULE, thickness: 0.45 });
    page.drawText(`Page ${pageNumber} / ${totalPages}`, { x: x + 8, y: 34, size: 7.2, font: regular, color: GREY });
    page.drawText(brandName.toUpperCase(), { x: right - 128, y: 34, size: 6.5, font: bold, color: GREY, maxWidth: 118 });
  };
  const drawTop = (page: PDFPage, continued: boolean) => {
    const top = PAGE_H - 38;
    const titleH = 27;
    rect(page, x + 7, top, width - 14, titleH, WHITE);
    const label = continued ? `${title} - CONTINUED` : title;
    const titleSize = 12;
    page.drawText(label, { x: x + 7 + (width - 14 - bold.widthOfTextAtSize(label, titleSize)) / 2, y: top - 18, size: titleSize, font: bold, color: NAVY });
    page.drawText("ORIGINAL FOR RECIPIENT", { x: right - 115, y: top - 17, size: 6.8, font: regular, color: GREY });
    const blockTop = top - titleH;
    const headerH = continued ? 54 : 116;
    rect(page, x + 7, blockTop, companyW, headerH, WHITE);
    rect(page, x + 7 + companyW, blockTop, metaW - 14, headerH, WHITE);
    if (!continued) {
      page.drawImage(logo, { x: x + 16, y: blockTop - 13 - logoHeight, width: logoWidth, height: logoHeight });
      let cy = blockTop - 15;
      const tx = x + 16;
      const textX = tx + logoWidth + 10;
      const textW = companyW - logoWidth - 36;
      const companyLines = [companyName, textValue(company.gstin) ? `GSTIN: ${textValue(company.gstin)}` : "", address, textValue(company.phone) ? `Mobile: ${textValue(company.phone)}` : "", textValue(company.email) ? `Email: ${textValue(company.email)}` : ""].filter(Boolean);
      companyLines.forEach((line, index) => {
        const size = index === 0 ? 11.5 : 7.5;
        const lines = wrap(line, index === 0 ? bold : regular, size, textW);
        lines.forEach((part) => {
          if (cy > blockTop - headerH + 4) {
            page.drawText(part, { x: textX, y: cy - size, size, font: index === 0 ? bold : regular, color: index === 0 ? NAVY : GREY, maxWidth: textW });
            cy -= size + 3;
          }
        });
      });
    } else {
      drawCell(page, x + 16, blockTop - 1, companyW - 18, headerH - 2, bold, 8, `${companyName}  |  ${invoice.invoiceNumber}`, { color: NAVY });
    }
    if (!continued) {
      const mx = x + 7 + companyW;
      const mw = metaW - 14;
      const split = mw / 2;
      const rows: [string, string][] = [["Invoice #", invoice.invoiceNumber], ["Invoice Date", formatDate(invoice.issueDate)], ["Place of Supply", supply], ["Payment Status", invoice.balancePaise <= 0 ? "PAID" : invoice.paidPaise > 0 ? "PARTIALLY PAID" : "UNPAID"]];
      rows.forEach(([label, value], index) => {
        const row = Math.floor(index / 2);
        const column = index % 2;
        const cx = mx + column * split;
        const cy = blockTop - row * (headerH / 2);
        if (column === 1) page.drawLine({ start: { x: cx, y: cy }, end: { x: cx, y: cy - headerH / 2 }, thickness: 0.45, color: RULE });
        if (row === 1) page.drawLine({ start: { x: mx, y: cy }, end: { x: mx + mw, y: cy }, thickness: 0.45, color: RULE });
        drawCell(page, cx, cy, split, headerH / 2, regular, 7.2, `${label}: ${value}`, { bold: true, padding: 6 });
      });
    }
    const customerTop = blockTop - headerH;
    const customerH = 70;
    rect(page, x + 7, customerTop, companyW, customerH, WHITE);
    rect(page, x + 7 + companyW, customerTop, metaW - 14, customerH, WHITE);
    if (!continued) {
      let cy = customerTop - 8;
      page.drawText("CUSTOMER DETAILS", { x: x + 16, y: cy - 7, size: 7.2, font: bold, color: NAVY }); cy -= 17;
      page.drawText(customerName, { x: x + 16, y: cy - 10, size: 9.3, font: bold, color: NAVY }); cy -= 13;
      const detail = [textValue(customer.contactPerson), customerAddress, textValue(customer.phone) ? `Mobile: ${textValue(customer.phone)}` : "", gstin ? `GSTIN: ${gstin}` : ""].filter(Boolean).join(" | ");
      const lines = wrap(detail, regular, 7, companyW - 30).slice(0, 4);
      for (const line of lines) { page.drawText(line, { x: x + 16, y: cy - 7, size: 7, font: regular, color: GREY }); cy -= 9; }
    } else drawCell(page, x + 16, customerTop - 1, companyW - 18, customerH - 2, regular, 7.5, `${customerName} | ${invoice.invoiceNumber}`, { color: GREY });
    const tableTop = customerTop - customerH;
    const headerHeight = 23;
    const tx = x + 7;
    const tableW = width - 14;
    rect(page, tx, tableTop, tableW, headerHeight, WHITE);
    const labels = ["#", "Service Description", "Rate", "Qty", "Amount"];
    let cx = tx;
    labels.forEach((label, i) => {
      const w = col[i];
      drawCell(page, cx, tableTop, w, headerHeight, bold, 7.3, label, { align: i === 0 || i === 3 ? "center" : i > 1 ? "right" : "left", color: NAVY, padding: 5 });
      if (i > 0) page.drawLine({ start: { x: cx, y: tableTop }, end: { x: cx, y: tableTop - headerHeight }, thickness: 0.4, color: RULE });
      cx += w;
    });
    return { y: tableTop - headerHeight, tableX: tx, tableW, col, headerHeight };
  };

  let page = pdf.addPage([PAGE_W, PAGE_H]); pages.push(page); drawOuter(page);
  let table = drawTop(page, false);
  let serviceTableStartY = table.y;
  const bodyBottom = tableBottom;
  const items = invoice.items ?? [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const desc = textValue(item.description);
    const itemDiscount = Number(item.discountPaise || 0);
    const description = itemDiscount > 0 ? `${desc} (discount ${money(itemDiscount)})` : desc;
    const lines = wrap(description, regular, 7.8, table.col[1] - 14);
    let rowHeight = Math.max(27, lines.length * 10 + 12);
    if (rowHeight > PAGE_H - 2 * OUTER - 130) rowHeight = PAGE_H - 2 * OUTER - 130;
    if (table.y - rowHeight < bodyBottom) {
      page = pdf.addPage([PAGE_W, PAGE_H]); pages.push(page); drawOuter(page); table = drawTop(page, true); serviceTableStartY = table.y;
    }
    const rowTop = table.y;
    page.drawRectangle({ x: table.tableX, y: rowTop - rowHeight, width: table.tableW, height: rowHeight, borderColor: RULE, borderWidth: 0.45 });
    let cx = table.tableX;
    for (let j = 0; j < table.col.length - 1; j++) { cx += table.col[j]; page.drawLine({ start: { x: cx, y: rowTop }, end: { x: cx, y: rowTop - rowHeight }, thickness: 0.4, color: RULE }); }
    let colX = table.tableX;
    drawCell(page, colX, rowTop, table.col[0], rowHeight, regular, 7.5, String(i + 1), { align: "center", padding: 4 }); colX += table.col[0];
    const descLines = wrap(description, regular, 7.8, table.col[1] - 14);
    descLines.forEach((line, index) => page.drawText(line, { x: colX + 7, y: rowTop - 12 - index * 10, size: 7.8, font: regular, color: NAVY, maxWidth: table.col[1] - 14 }));
    colX += table.col[1];
    drawCell(page, colX, rowTop, table.col[2], rowHeight, regular, 7.1, money(item.ratePaise), { align: "right", padding: 5 }); colX += table.col[2];
    drawCell(page, colX, rowTop, table.col[3], rowHeight, regular, 7.1, String(item.quantity), { align: "center", padding: 4 }); colX += table.col[3];
    drawCell(page, colX, rowTop, table.col[4], rowHeight, bold, 7.1, money(item.amountPaise), { align: "right", padding: 5 });
    table.y -= rowHeight;
  }

  // Keep the totals, amount in words, payment information, bank details and signatory together.
  const discount = Number(invoice.discountPaise || 0);
  const taxable = Math.max(0, Number(invoice.subtotalPaise || 0) - discount);
  const totalRows: [string, string, boolean?][] = [
    ["Total Services / Qty", `${items.length} / ${items.reduce((n, it) => n + Number(it.quantity || 0), 0)}`],
    ["Subtotal", money(invoice.subtotalPaise)],
  ];
  if (discount > 0) totalRows.push(["Discount", `- ${money(discount)}`]);
  if (invoice.gstEnabled) {
    totalRows.push(["Taxable Value", money(taxable)]);
    if (invoice.gstType === "INTER_STATE") totalRows.push([`IGST (${invoice.gstRatePercent ?? 18}%)`, money(invoice.igstPaise || 0)]);
    else {
      totalRows.push([`CGST (${((invoice.gstRatePercent ?? 18) / 2).toFixed(1)}%)`, money(invoice.cgstPaise || 0)]);
      totalRows.push([`SGST (${((invoice.gstRatePercent ?? 18) / 2).toFixed(1)}%)`, money(invoice.sgstPaise || 0)]);
    }
  }
  totalRows.push(["Total", money(invoice.totalPaise), true]);
  const paid = Math.max(0, Number(invoice.paidPaise || 0));
  const advanceApplied = Math.max(0, Number(invoice.advanceAppliedPaise || 0));
  if (advanceApplied > 0) totalRows.push(["Advance applied", money(advanceApplied)]);
  totalRows.push(["Amount received", money(paid)]);
  totalRows.push(["Outstanding", money(Math.max(0, Number(invoice.balancePaise || 0))), true]);
  const bankLines = [
    textValue(company.bankAccountHolder) ? `Account Name: ${textValue(company.bankAccountHolder)}` : "",
    textValue(company.bankName) ? `Bank: ${textValue(company.bankName)}` : "",
    textValue(company.accountNumber) ? `Account Number: ${textValue(company.accountNumber)}` : "",
    textValue(company.ifscCode) ? `IFSC Code: ${textValue(company.ifscCode)}` : "",
    textValue(company.upiId) ? `UPI ID: ${textValue(company.upiId)}` : "",
  ].filter(Boolean);
  const detailsHeight = (111 + (bankLines.length > 0 ? 81 : 0)) + totalRows.length * 14;
  if (table.y - detailsHeight < 75) { page = pdf.addPage([PAGE_W, PAGE_H]); pages.push(page); drawOuter(page); table = drawTop(page, true); serviceTableStartY = table.y; }
  const minServiceBodyHeight = 150;
  const currentServiceBodyHeight = serviceTableStartY - table.y;
  if (currentServiceBodyHeight < minServiceBodyHeight && table.y - minServiceBodyHeight > detailsHeight + 75) {
    const emptyHeight = minServiceBodyHeight - currentServiceBodyHeight;
    const tableX = table.tableX;
    page.drawRectangle({ x: tableX, y: table.y - emptyHeight, width: table.tableW, height: emptyHeight, borderColor: RULE, borderWidth: 0.45 });
    let lineX = tableX;
    for (let index = 0; index < table.col.length - 1; index++) { lineX += table.col[index]; page.drawLine({ start: { x: lineX, y: table.y }, end: { x: lineX, y: table.y - emptyHeight }, thickness: 0.4, color: RULE }); }
    table.y -= emptyHeight;
  }
  let y = table.y - 7;
  const totalTop = y;
  const summaryWidth = 218;
  const summaryX = right - 7 - summaryWidth;
  const sumHeight = totalRows.length * 14 + 5;
  rect(page, table.tableX, totalTop, table.tableW, sumHeight, WHITE);
  const leftY = totalTop - 15;
  page.drawText(`Total Services / Qty: ${items.length} / ${items.reduce((n, it) => n + Number(it.quantity || 0), 0)}`, { x: table.tableX + 8, y: leftY, size: 7.3, font: regular, color: GREY });
  let sy = totalTop - 14;
  totalRows.slice(1).forEach(([label, value, isTotal]) => {
    const font = isTotal ? bold : regular;
    const size = isTotal ? 9.5 : 7.4;
    page.drawText(label, { x: summaryX + 5, y: sy - size, size, font, color: isTotal ? NAVY : GREY });
    const amountWidth = font.widthOfTextAtSize(value, size);
    page.drawText(value, { x: table.tableX + table.tableW - amountWidth - 7, y: sy - size, size, font, color: NAVY });
    sy -= isTotal ? 18 : 14;
  });
  y = totalTop - sumHeight;

  const wordsHeight = 31;
  rect(page, table.tableX, y, table.tableW, wordsHeight, WHITE);
  const words = `INR ${numberToIndianRupeesWords(invoice.totalPaise / 100)}`;
  drawCell(page, table.tableX, y, table.tableW, wordsHeight, regular, 7.2, `Total amount (in words): ${words}`, { color: NAVY });
  y -= wordsHeight;

  const bankX = table.tableX;
  const bankW = table.tableW * 0.58;
  const signW = table.tableW - bankW;
  const bankH = 81;
  if (bankLines.length > 0) {
    rect(page, bankX, y, bankW, bankH, WHITE);
    rect(page, bankX + bankW, y, signW, bankH, WHITE);
    page.drawText("Bank Details", { x: bankX + 8, y: y - 15, size: 7.8, font: bold, color: NAVY });
    bankLines.slice(0, 5).forEach((line, index) => page.drawText(line, { x: bankX + 8, y: y - 29 - index * 10, size: 6.8, font: regular, color: GREY, maxWidth: bankW - 16 }));
    page.drawText(`For ${companyName}`, { x: bankX + bankW + 8, y: y - 16, size: 7.4, font: bold, color: NAVY, maxWidth: signW - 16 });
    page.drawText("Authorised Signatory", { x: bankX + bankW + 8, y: y - bankH + 13, size: 7, font: regular, color: GREY });
    y -= bankH;
  }

  const paymentH = 68;
  const payW = table.tableW * 0.58;
  rect(page, bankX, y, payW, paymentH, WHITE);
  rect(page, bankX + payW, y, table.tableW - payW, paymentH, WHITE);
  page.drawText("Payment Details", { x: bankX + 8, y: y - 15, size: 7.8, font: bold, color: NAVY });
  const paymentStatus = invoice.balancePaise <= 0 ? "Fully paid" : paid > 0 ? "Partially paid" : "Unpaid";
  page.drawText(`Status: ${paymentStatus}`, { x: bankX + 8, y: y - 29, size: 7.2, font: regular, color: NAVY });
  if (invoice.paymentMode) page.drawText(`Method: ${textValue(invoice.paymentMode)}`, { x: bankX + 8, y: y - 42, size: 7.2, font: regular, color: NAVY });
  page.drawText("Terms and Conditions", { x: bankX + payW + 8, y: y - 15, size: 7.8, font: bold, color: NAVY });
  const terms = textValue(invoice.termsAndConditions || invoice.paymentTerms || invoice.notes);
  if (terms) {
    wrap(terms, regular, 6.7, table.tableW - payW - 18).slice(0, 3).forEach((line, index) => page.drawText(line, { x: bankX + payW + 8, y: y - 29 - index * 9, size: 6.7, font: regular, color: GREY, maxWidth: table.tableW - payW - 16 }));
  }
  y -= paymentH;

  const totalPages = pdf.getPageCount();
  pages.forEach((p, index) => drawFooter(p, index + 1, totalPages));
  return pdf.save();
}
