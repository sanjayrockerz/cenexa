import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { InvoiceEntity } from "@/types/admin";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";
import { sanitizePdfValue } from "./text";
import { embedCenexaPdfFonts } from "./fonts";

type InvoicePdfInput = InvoiceEntity & {
  previewOnly?: boolean;
  projectReference?: string;
  agreementReference?: string;
  advanceRequestSnapshot?: { requestedPaise: number; receivedPaise: number; balancePaise: number; dueDate?: string };
  companySnapshot?: Record<string, unknown>;
  customerSnapshot?: Record<string, unknown>;
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 32;
const INK = rgb(0.08, 0.09, 0.11);
const MUTED = rgb(0.27, 0.29, 0.32);
const RULE = rgb(0.67, 0.69, 0.72);

const value = (input: unknown) => String(input ?? "").trim();
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(paise || 0) / 100);

function formatDate(raw: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw || "");
  if (!match) return raw || "";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        if (line) lines.push(line);
        line = "";
        let part = "";
        for (const character of word) {
          if (part && font.widthOfTextAtSize(part + character, size) > maxWidth) {
            lines.push(part);
            part = character;
          } else part += character;
        }
        line = part;
        continue;
      }
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
      else { if (line) lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    if (!words.length && paragraph === "") lines.push("");
  }
  return lines.length ? lines : [""];
}

function hline(page: PDFPage, x1: number, x2: number, y: number, thickness = 0.5) {
  page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color: RULE });
}

function vline(page: PDFPage, x: number, y1: number, y2: number, thickness = 0.5) {
  page.drawLine({ start: { x, y: y1 }, end: { x, y: y2 }, thickness, color: RULE });
}

function drawWrapped(page: PDFPage, lines: string[], x: number, top: number, font: PDFFont, size: number, leading: number, color = INK, maxWidth?: number) {
  lines.forEach((line, index) => page.drawText(line, {
    x,
    y: top - size - index * leading,
    size,
    font,
    color,
    ...(maxWidth ? { maxWidth } : {}),
  }));
}

function stateNameFromGstin(gstin: string): string {
  const states: Record<string, string> = {
    "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
  };
  const code = gstin.slice(0, 2);
  return states[code] ? `${code} - ${states[code]}` : "";
}

function tableWidths(width: number) {
  return [0.045, 0.58, 0.14, 0.075, 0.16].map((fraction) => width * fraction);
}

export async function generateInvoicePdf(raw: InvoicePdfInput, logoBytes?: Uint8Array): Promise<Uint8Array> {
  const invoice = sanitizePdfValue(raw, true) as InvoicePdfInput;
  if (!logoBytes?.length) throw new Error("The approved Cenexa symbol is required to render an invoice.");

  const pdf = await PDFDocument.create();
  const { regular, bold } = await embedCenexaPdfFonts(pdf);
  const logo = await pdf.embedPng(logoBytes);
  const company = invoice.companySnapshot ?? {};
  const customer = invoice.customerSnapshot ?? {};
  const companyName = value(company.legalName || company.companyName);
  const customerName = value(customer.companyName || invoice.customerName);
  if (!companyName || !customerName) throw new Error("Verified company and customer names are required to render an invoice.");

  const left = MARGIN;
  const right = PAGE_W - MARGIN;
  const docWidth = right - left;
  const bodyLeft = left + 1;
  const bodyRight = right - 1;
  const bodyWidth = bodyRight - bodyLeft;
  const isAdvance = invoice.invoiceType === "ADVANCE_INVOICE";
  const title = isAdvance ? "ADVANCE" : invoice.invoiceType === "CREDIT" ? "CREDIT NOTE" : "INVOICE";
  const isDraft = invoice.status === "DRAFT";
  const customerGstin = value(customer.gstin || invoice.customerGstin);
  const supply = stateNameFromGstin(customerGstin);
  const items = invoice.items || [];
  const columns = tableWidths(bodyWidth);

  const bankFields = [
    value(company.bankAccountHolder) ? ["Account Name", value(company.bankAccountHolder)] : null,
    value(company.bankName) ? ["Bank", value(company.bankName)] : null,
    value(company.accountNumber) ? ["Account Number", value(company.accountNumber)] : null,
    value(company.ifscCode) ? ["IFSC", value(company.ifscCode)] : null,
    value(company.bankBranch) ? ["Branch", value(company.bankBranch)] : null,
    value(company.gpayNumber) ? ["GPay", value(company.gpayNumber)] : null,
    value(company.upiId) ? ["UPI ID", value(company.upiId)] : null,
  ].filter((row): row is [string, string] => Boolean(row));
  const completeBank = bankFields.some(([label]) => label === "Account Name") &&
    bankFields.some(([label]) => label === "Bank") && bankFields.some(([label]) => label === "Account Number") &&
    bankFields.some(([label]) => label === "IFSC");
  const verifiedBankRows = completeBank ? bankFields : bankFields.filter(([label]) => label === "GPay" || label === "UPI ID");
  const showBank = verifiedBankRows.length > 0;

  const totals: Array<{ label: string; amount: string; emphasis?: "total" | "balance"; separator?: boolean }> = [
    { label: "Subtotal", amount: money(invoice.subtotalPaise) },
  ];
  if (invoice.discountPaise > 0) totals.push({ label: "Discount", amount: `-${money(invoice.discountPaise)}` });
  if (invoice.gstEnabled) {
    totals.push({ label: "Taxable amount", amount: money(Math.max(0, invoice.subtotalPaise - invoice.discountPaise)) });
    if (invoice.gstType === "INTER_STATE") totals.push({ label: `IGST (${invoice.gstRatePercent ?? 18}%)`, amount: money(invoice.igstPaise) });
    else {
      totals.push({ label: `CGST (${((invoice.gstRatePercent ?? 18) / 2).toFixed(1)}%)`, amount: money(invoice.cgstPaise) });
      totals.push({ label: `SGST (${((invoice.gstRatePercent ?? 18) / 2).toFixed(1)}%)`, amount: money(invoice.sgstPaise) });
    }
  }
  totals.push({ label: isAdvance ? "Advance received" : "Invoice total", amount: money(invoice.totalPaise), emphasis: "total", separator: true });
  if ((invoice.advanceAppliedPaise || 0) > 0) totals.push({ label: "Advance adjustment", amount: money(invoice.advanceAppliedPaise || 0) });
  if (!isAdvance) {
    totals.push({ label: "Amount received", amount: money(invoice.paidPaise) });
    totals.push({ label: "Balance due", amount: money(invoice.balancePaise), emphasis: "balance", separator: true });
  }

  const terms = value(invoice.termsAndConditions || invoice.paymentTerms || invoice.notes);
  const termsWidth = bodyWidth * 0.41 - 18;
  const termLines = terms ? wrap(terms, regular, 8, termsWidth) : [];
  const pageList: PDFPage[] = [];
  const frame = (page: PDFPage) => page.drawRectangle({ x: left, y: 43, width: docWidth, height: PAGE_H - 75, borderColor: RULE, borderWidth: 0.65 });
  const footer = (page: PDFPage, pageNumber: number, totalPages: number) => {
    page.drawText(`Page ${pageNumber} of ${totalPages}`, { x: left, y: 25, size: 7, font: regular, color: MUTED });
    const brand = companyName.toUpperCase();
    page.drawText(brand, { x: right - bold.widthOfTextAtSize(brand, 7), y: 25, size: 7, font: bold, color: MUTED });
  };

  const drawHeading = (page: PDFPage, continued: boolean) => {
    frame(page);
    let top = PAGE_H - 38;
    const titleHeight = 27;
    const titleText = continued ? `${title} - CONTINUED` : title;
    const titleSize = 14;
    page.drawText(titleText, { x: left + (docWidth - bold.widthOfTextAtSize(titleText, titleSize)) / 2, y: top - 19, size: titleSize, font: bold, color: INK });
    if (!continued && isDraft) {
      const previewLabel = "UNISSUED PREVIEW";
      page.drawText(previewLabel, { x: right - 10 - regular.widthOfTextAtSize(previewLabel, 7), y: top - 18, size: 7, font: regular, color: MUTED });
    }
    top -= titleHeight;
    hline(page, bodyLeft, bodyRight, top);

    if (continued) {
      const compactHeight = 31;
      page.drawText(companyName, { x: bodyLeft + 10, y: top - 18, size: 9.5, font: bold, color: INK, maxWidth: bodyWidth * 0.55 - 20 });
      page.drawText(`${isAdvance ? "Advance" : "Invoice"} ${isDraft ? "Preview" : value(invoice.invoiceNumber)}`, { x: bodyLeft + bodyWidth * 0.6 + 10, y: top - 18, size: 8.5, font: regular, color: INK, maxWidth: bodyWidth * 0.4 - 20 });
      top -= compactHeight;
      hline(page, bodyLeft, bodyRight, top);
      const referenceHeight = 25;
      page.drawText(`Customer: ${customerName}`, { x: bodyLeft + 10, y: top - 16, size: 8.5, font: bold, color: INK, maxWidth: bodyWidth - 20 });
      top -= referenceHeight;
      hline(page, bodyLeft, bodyRight, top);
    } else {
      const headerHeight = 106;
      const splitX = bodyLeft + bodyWidth * 0.6;
      const iconMaxWidth = 84;
      const iconMaxHeight = 88;
      const scale = Math.min(iconMaxWidth / logo.width, iconMaxHeight / logo.height);
      const iconWidth = logo.width * scale;
      const iconHeight = logo.height * scale;
      const iconX = bodyLeft + 10;
      const iconY = top - (headerHeight + iconHeight) / 2;
      page.drawImage(logo, { x: iconX, y: iconY, width: iconWidth, height: iconHeight });

      const companyX = iconX + iconWidth + 13;
      const companyWidth = splitX - companyX - 9;
      let companyTop = top - 10;
      const companyDetails: Array<{ text: string; size: number; font: PDFFont; color: typeof INK }> = [
        { text: companyName, size: 13.5, font: bold, color: INK },
        ...(value(company.gstin) ? [{ text: `GSTIN: ${value(company.gstin)}`, size: 8.8, font: regular, color: INK }] : []),
        ...(value(company.address) ? [{ text: value(company.address), size: 8.8, font: regular, color: INK }] : []),
        ...(value(company.phone) ? [{ text: `Mobile: ${value(company.phone)}`, size: 8.8, font: regular, color: INK }] : []),
        ...(value(company.email) ? [{ text: value(company.email), size: 8.8, font: regular, color: INK }] : []),
      ];
      for (const detail of companyDetails) {
        const lines = wrap(detail.text, detail.font, detail.size, companyWidth);
        drawWrapped(page, lines, companyX, companyTop, detail.font, detail.size, detail.size + 2, detail.color, companyWidth);
        companyTop -= lines.length * (detail.size + 2) + 2;
      }

      vline(page, splitX, top, top - headerHeight);
      const metaX = splitX;
      const metaWidth = bodyRight - metaX;
      const half = metaWidth / 2;
      const metaRows: Array<[string, string]> = [
        [isAdvance ? "Advance No." : "Invoice No.", invoice.previewOnly ? `${value(invoice.invoiceNumber)} (Expected)` : isDraft ? "Assigned on issue" : value(invoice.invoiceNumber)],
        ["Date", formatDate(invoice.issueDate)],
        ["Place of Supply", supply],
        ["Due Date", formatDate(invoice.dueDate)],
      ];
      vline(page, metaX + half, top, top - headerHeight);
      hline(page, metaX, bodyRight, top - headerHeight / 2);
      metaRows.forEach(([label, content], index) => {
        const row = Math.floor(index / 2);
        const col = index % 2;
        const cellX = metaX + col * half;
        const cellTop = top - row * headerHeight / 2;
        page.drawText(label, { x: cellX + 8, y: cellTop - 17, size: 8, font: regular, color: MUTED, maxWidth: half - 16 });
        drawWrapped(page, wrap(content, bold, 9.3, half - 16).slice(0, 3), cellX + 8, cellTop - 24, bold, 9.3, 11, INK, half - 16);
      });
      top -= headerHeight;
      hline(page, bodyLeft, bodyRight, top);

      const addressLines = value(customer.billingAddress) ? wrap(value(customer.billingAddress), regular, 8.5, bodyWidth - 20) : [];
      const customerRows = [
        ...(addressLines.length ? [{ label: "Address", lines: addressLines }] : []),
        ...(value(customer.phone) ? [{ label: "Mobile", lines: wrap(value(customer.phone), regular, 8.5, bodyWidth - 64) }] : []),
        ...(value(customer.email) ? [{ label: "Email", lines: wrap(value(customer.email), regular, 8.5, bodyWidth - 64) }] : []),
        ...(customerGstin ? [{ label: "GSTIN", lines: wrap(customerGstin, regular, 8.5, bodyWidth - 64) }] : []),
        ...(value(invoice.projectReference) ? [{ label: "Project", lines: wrap(value(invoice.projectReference), regular, 8.5, bodyWidth - 64) }] : []),
        ...(value(invoice.agreementReference) ? [{ label: "Agreement", lines: wrap(value(invoice.agreementReference), regular, 8.5, bodyWidth - 64) }] : []),
      ];
      const rowHeight = customerRows.reduce((height, row) => height + Math.max(13, row.lines.length * 10 + 3), 0);
      const customerHeight = 47 + rowHeight;
      page.drawText("Customer Details", { x: bodyLeft + 10, y: top - 15, size: 8.5, font: bold, color: INK });
      page.drawText(customerName, { x: bodyLeft + 10, y: top - 31, size: 11, font: bold, color: INK, maxWidth: bodyWidth - 20 });
      let customerY = top - 46;
      for (const row of customerRows) {
        const labelWidth = 42;
        page.drawText(`${row.label}:`, { x: bodyLeft + 10, y: customerY - 8.5, size: 8.5, font: bold, color: INK, maxWidth: labelWidth });
        drawWrapped(page, row.lines, bodyLeft + 10 + labelWidth, customerY, regular, 8.5, 10, INK, bodyWidth - labelWidth - 20);
        customerY -= Math.max(13, row.lines.length * 10 + 3);
      }
      top -= customerHeight;
      hline(page, bodyLeft, bodyRight, top);
    }

    const tableTop = top;
    const tableHeaderHeight = 25;
    const tableBottomHeader = tableTop - tableHeaderHeight;
    let colX = bodyLeft;
    vline(page, bodyLeft, tableTop, tableBottomHeader);
    const headers = ["#", "Service Description", "Rate", "Qty", "Amount"];
    headers.forEach((header, index) => {
      const align = index === 0 || index === 3 ? "center" : index > 1 ? "right" : "left";
      const size = 8.5;
      const textWidth = bold.widthOfTextAtSize(header, size);
      const tx = align === "center" ? colX + (columns[index] - textWidth) / 2 : align === "right" ? colX + columns[index] - 8 - textWidth : colX + 8;
      page.drawText(header, { x: tx, y: tableTop - 16, size, font: bold, color: INK });
      colX += columns[index];
      if (index < columns.length - 1) vline(page, colX, tableTop, tableBottomHeader);
    });
    hline(page, bodyLeft, bodyRight, tableBottomHeader);
    vline(page, bodyRight, tableTop, tableBottomHeader);
    return { y: tableBottomHeader, tableTop, tableBottomHeader };
  };

  let page = pdf.addPage([PAGE_W, PAGE_H]);
  pageList.push(page);
  let table = drawHeading(page, false);
  let pageBodyStart = table.y;
  const rowHeights: number[] = [];
  const descriptions = items.map((item) => {
    const desc = value(item.description);
    const discountText = Number(item.discountPaise || 0) > 0 ? ` (line discount ${money(item.discountPaise || 0)})` : "";
    const lines = wrap(`${desc}${discountText}`, regular, 8.4, columns[1] - 16);
    const height = Math.max(27, lines.length * 10.5 + 13);
    rowHeights.push(height);
    return lines;
  });

  const countText = `Total Services / Qty: ${items.length} / ${items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}`;
  const summaryHeight = 27 + totals.reduce((height, row) => height + (row.emphasis ? 18 : 15), 0);
  const amountInWords = numberToIndianRupeesWords(invoice.totalPaise / 100)
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const words = `Amount in words: INR ${amountInWords}`;
  const wordsLines = wrap(words, regular, 8.4, bodyWidth - 20);
  const wordsHeight = Math.max(31, wordsLines.length * 10 + 14);
  const bankHeight = showBank ? Math.max(68, 30 + verifiedBankRows.length * 11) : 0;
  const paymentHeight = Math.max(55, 34 + termLines.length * 9);
  const finalBlockHeight = 20 + summaryHeight + wordsHeight + bankHeight + paymentHeight + 2;
  const contentFloor = 43 + finalBlockHeight;

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const rowHeight = rowHeights[index];
    const isLastItem = index === items.length - 1;
    const reserve = isLastItem ? finalBlockHeight : Math.max(54, rowHeights[index + 1] || 0);
    if (table.y - rowHeight < 43 + reserve) {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      pageList.push(page);
      table = drawHeading(page, true);
      pageBodyStart = table.y;
    }
    const top = table.y;
    const bottom = top - rowHeight;
    let x = bodyLeft;
    const cellTexts = [String(index + 1), "", money(item.ratePaise), String(item.quantity), money(item.amountPaise)];
    for (let col = 0; col < columns.length; col += 1) {
      if (col === 1) drawWrapped(page, descriptions[index], x + 8, top - 7, regular, 8.4, 10.5, INK, columns[col] - 16);
      else {
        const size = 8.4;
        const textWidth = regular.widthOfTextAtSize(cellTexts[col], size);
        const tx = col === 0 ? x + (columns[col] - textWidth) / 2 : col === 3 ? x + (columns[col] - textWidth) / 2 : x + columns[col] - 8 - textWidth;
        page.drawText(cellTexts[col], { x: tx, y: top - (rowHeight + size) / 2, size, font: regular, color: INK });
      }
      x += columns[col];
      if (col < columns.length - 1) vline(page, x, top, bottom);
    }
    hline(page, bodyLeft, bodyRight, bottom);
    table.y = bottom;
  }

  if (!items.length) {
    const emptyHeight = 32;
    const bottom = table.y - emptyHeight;
    hline(page, bodyLeft, bodyRight, bottom);
    table.y = bottom;
  }

  // A single shared grid area balances short invoices without adding empty rows per item.
  const usedBodyHeight = pageBodyStart - table.y;
  const availableBodyHeight = Math.max(0, pageBodyStart - contentFloor);
  const targetBodyHeight = pageList.length === 1 ? Math.min(240, availableBodyHeight) : 0;
  if (usedBodyHeight < targetBodyHeight) {
    const emptyBottom = pageBodyStart - targetBodyHeight;
    let dividerX = bodyLeft;
    for (const width of columns.slice(0, -1)) {
      dividerX += width;
      vline(page, dividerX, table.tableBottomHeader, emptyBottom);
    }
    hline(page, bodyLeft, bodyRight, emptyBottom);
    table.y = emptyBottom;
  }

  hline(page, bodyLeft, bodyRight, table.y);
  page.drawText(countText, { x: bodyLeft + 9, y: table.y - 14, size: 8.4, font: regular, color: INK, maxWidth: bodyWidth * 0.5 - 18 });
  hline(page, bodyLeft, bodyRight, table.y - 21);
  let summaryY = table.y - 27;
  const summaryX = bodyLeft + bodyWidth * 0.53;
  const summaryRight = bodyRight - 10;
  const amountFontSize = 9;
  const labelFontSize = 9;
  const labelWidth = bodyWidth * 0.31;
  for (const row of totals) {
    const rowHeight = row.emphasis ? 18 : 15;
    if (row.separator) hline(page, summaryX, summaryRight, summaryY - 1, row.emphasis === "total" ? 0.65 : 0.5);
    const font = row.emphasis ? bold : regular;
    const size = row.emphasis === "total" ? 11.5 : row.emphasis === "balance" ? 10.5 : labelFontSize;
    page.drawText(row.label, { x: summaryX + 4, y: summaryY - size - 2, size, font, color: INK, maxWidth: labelWidth });
    const amountWidth = font.widthOfTextAtSize(row.amount, row.emphasis ? size : amountFontSize);
    page.drawText(row.amount, { x: summaryRight - amountWidth, y: summaryY - size - 2, size: row.emphasis ? size : amountFontSize, font, color: INK });
    summaryY -= rowHeight;
  }
  let y = table.y - summaryHeight;

  hline(page, bodyLeft, bodyRight, y);
  drawWrapped(page, wordsLines, bodyLeft + 10, y - 8, regular, 8.4, 10, INK, bodyWidth - 20);
  y -= wordsHeight;

  if (showBank) {
    hline(page, bodyLeft, bodyRight, y);
    const splitX = bodyLeft + bodyWidth * 0.59;
    vline(page, splitX, y, y - bankHeight);
    page.drawText("Bank Details", { x: bodyLeft + 10, y: y - 15, size: 9.5, font: bold, color: INK });
    verifiedBankRows.forEach(([label, content], index) => {
      const rowY = y - 30 - index * 11;
      page.drawText(`${label}:`, { x: bodyLeft + 10, y: rowY, size: 8.3, font: bold, color: INK, maxWidth: 82 });
      page.drawText(content, { x: bodyLeft + 94, y: rowY, size: 8.3, font: regular, color: INK, maxWidth: splitX - bodyLeft - 104 });
    });
    page.drawText(`For ${companyName}`, { x: splitX + 10, y: y - 16, size: 9.2, font: bold, color: INK, maxWidth: bodyRight - splitX - 20 });
    page.drawText("Authorised Signatory", { x: splitX + 10, y: y - bankHeight + 13, size: 8.5, font: regular, color: INK });
    y -= bankHeight;
  }

  hline(page, bodyLeft, bodyRight, y);
  const paySplitX = bodyLeft + bodyWidth * 0.59;
  vline(page, paySplitX, y, y - paymentHeight);
  page.drawText("Payment Details", { x: bodyLeft + 10, y: y - 16, size: 9.5, font: bold, color: INK });
  const status = invoice.balancePaise <= 0 ? "Fully paid" : invoice.paidPaise > 0 ? "Partially paid" : "Unpaid";
  page.drawText(`Status: ${status}`, { x: bodyLeft + 10, y: y - 31, size: 8.4, font: regular, color: INK });
  if (invoice.paymentMode) page.drawText(`Payment mode: ${value(invoice.paymentMode).replaceAll("_", " ")}`, { x: bodyLeft + 10, y: y - 44, size: 8.4, font: regular, color: INK });
  page.drawText("Terms and Conditions", { x: paySplitX + 10, y: y - 16, size: 9.5, font: bold, color: INK });
  if (termLines.length) drawWrapped(page, termLines, paySplitX + 10, y - 26, regular, 8, 9, INK, termsWidth);
  y -= paymentHeight;
  hline(page, bodyLeft, bodyRight, y);

  const totalPages = pdf.getPageCount();
  pageList.forEach((current, index) => footer(current, index + 1, totalPages));
  return pdf.save();
}
