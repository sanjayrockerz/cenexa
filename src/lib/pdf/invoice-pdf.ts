import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { InvoiceEntity, formatPaise } from "@/types/admin";
import { numberToIndianRupeesWords } from "@/lib/utils/currency";

export async function generateInvoicePdf(invoice: InvoiceEntity): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Standard A4: 595.28 x 841.89 points
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(11 / 255, 31 / 255, 64 / 255);
  const blue = rgb(18 / 255, 75 / 255, 255 / 255);
  const lightBlueBg = rgb(238 / 255, 244 / 255, 255 / 255);
  const slateText = rgb(100 / 255, 116 / 255, 139 / 255);
  const darkText = rgb(30 / 255, 41 / 255, 59 / 255);
  const lineBorder = rgb(226 / 255, 232 / 255, 240 / 255);

  let y = height - 50;

  // 1. Header: Logo & Company Info on Left, Invoice Title on Right
  // Draw Logo badge (blue rounded rectangle)
  page.drawRectangle({
    x: 40,
    y: y - 24,
    width: 24,
    height: 24,
    color: blue,
  });
  page.drawText("C", {
    x: 47,
    y: y - 18,
    size: 14,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText("CENEXA", {
    x: 72,
    y: y - 12,
    size: 14,
    font: fontBold,
    color: navy,
  });
  page.drawText("SYSTEMS", {
    x: 72,
    y: y - 22,
    size: 7,
    font: fontBold,
    color: slateText,
  });

  // Top Right: INVOICE title
  page.drawText("INVOICE", {
    x: width - 180,
    y: y - 12,
    size: 22,
    font: fontBold,
    color: navy,
  });
  const docType = invoice.invoiceType.replace("_", " ");
  page.drawText(docType, {
    x: width - 180,
    y: y - 24,
    size: 9,
    font: fontBold,
    color: slateText,
  });

  y -= 45;
  // Subtitle / Company address
  page.drawText("Level 4, Digital Towers, Electronic City, Bangalore, KA 560100", {
    x: 40,
    y,
    size: 8,
    font,
    color: slateText,
  });
  y -= 11;
  page.drawText("contact@cenexasystems.com  ·  +91 99949 81576  ·  GSTIN: 29ABCDE1234F1Z5", {
    x: 40,
    y,
    size: 8,
    font,
    color: slateText,
  });

  y -= 14;
  page.drawLine({
    start: { x: 40, y },
    end: { x: width - 40, y },
    thickness: 1,
    color: lineBorder,
  });

  y -= 25;

  // 2. Bill To & Invoice Meta Information
  const metaY = y;
  // Left: Bill To
  page.drawText("BILL TO", {
    x: 40,
    y: metaY,
    size: 8,
    font: fontBold,
    color: slateText,
  });
  page.drawText(invoice.customerName || "Customer Business", {
    x: 40,
    y: metaY - 14,
    size: 13,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Customer code: ${invoice.customerId ? invoice.customerId.toUpperCase() : "CUS-0001"}`, {
    x: 40,
    y: metaY - 26,
    size: 9,
    font,
    color: slateText,
  });
  if (invoice.customerGstin) {
    page.drawText(`GSTIN: ${invoice.customerGstin}`, {
      x: 40,
      y: metaY - 37,
      size: 9,
      font,
      color: slateText,
    });
  }

  // Right: Invoice Meta
  const rightColX = width - 210;
  page.drawText("Invoice number", { x: rightColX, y: metaY, size: 9, font, color: slateText });
  page.drawText(invoice.invoiceNumber, { x: width - 110, y: metaY, size: 9, font: fontBold, color: navy });

  page.drawText("Invoice date", { x: rightColX, y: metaY - 14, size: 9, font, color: slateText });
  page.drawText(invoice.issueDate, { x: width - 110, y: metaY - 14, size: 9, font: fontBold, color: navy });

  page.drawText("Due date", { x: rightColX, y: metaY - 28, size: 9, font, color: slateText });
  page.drawText(invoice.dueDate, { x: width - 110, y: metaY - 28, size: 9, font: fontBold, color: navy });

  page.drawText("Project", { x: rightColX, y: metaY - 42, size: 9, font, color: slateText });
  page.drawText("PRJ-0001", { x: width - 110, y: metaY - 42, size: 9, font: fontBold, color: navy });

  y -= 65;

  // 3. Line Items Table
  // Header
  page.drawRectangle({
    x: 40,
    y: y - 18,
    width: width - 80,
    height: 22,
    color: navy,
  });

  page.drawText("Description", { x: 50, y: y - 12, size: 8, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Timeline", { x: 260, y: y - 12, size: 8, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Qty", { x: 350, y: y - 12, size: 8, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Rate (INR)", { x: 400, y: y - 12, size: 8, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Amount (INR)", { x: 485, y: y - 12, size: 8, font: fontBold, color: rgb(1, 1, 1) });

  y -= 20;

  // Items
  const items = invoice.items && invoice.items.length > 0 ? invoice.items : [
    {
      description: "Website development and deployment",
      billingTimeline: "ONE_TIME" as const,
      quantity: 1,
      ratePaise: invoice.subtotalPaise || 5000000,
      amountPaise: invoice.subtotalPaise || 5000000,
    },
  ];

  for (const item of items) {
    page.drawLine({
      start: { x: 40, y },
      end: { x: width - 40, y },
      thickness: 0.5,
      color: lineBorder,
    });

    const rateRupees = (item.ratePaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    const amountRupees = (item.amountPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    const timelineLabel = item.billingTimeline === "ONE_TIME" ? "One-time" : item.billingTimeline === "MONTHLY" ? "Monthly" : item.billingTimeline === "YEARLY" ? "Yearly" : "Weekly";

    page.drawText(item.description, { x: 50, y: y - 14, size: 8.5, font, color: darkText });
    page.drawText(timelineLabel, { x: 260, y: y - 14, size: 8.5, font, color: slateText });
    page.drawText(String(item.quantity), { x: 355, y: y - 14, size: 8.5, font, color: darkText });
    page.drawText(rateRupees, { x: 400, y: y - 14, size: 8.5, font, color: darkText });
    page.drawText(amountRupees, { x: 485, y: y - 14, size: 8.5, font: fontBold, color: darkText });

    y -= 22;
  }

  page.drawLine({
    start: { x: 40, y },
    end: { x: width - 40, y },
    thickness: 1,
    color: lineBorder,
  });

  y -= 15;

  // 4. Financial Summary
  const summaryX = width - 210;
  const summaryValX = width - 50;

  const subtotalFormatted = (invoice.subtotalPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  const discountFormatted = (invoice.discountPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  const gstFormatted = invoice.gstEnabled
    ? (invoice.totalTaxPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })
    : "Not applied";
  const totalFormatted = (invoice.totalPaise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  const advanceAppliedFormatted = (invoice.paidPaise > 0 && invoice.status !== "PAID"
    ? invoice.paidPaise / 100
    : 0
  ).toLocaleString("en-IN", { minimumFractionDigits: 2 });

  page.drawText("Subtotal", { x: summaryX, y, size: 9, font, color: slateText });
  page.drawText(`INR ${subtotalFormatted}`, { x: summaryValX - 70, y, size: 9, font: fontBold, color: darkText });
  y -= 14;

  page.drawText("Discount", { x: summaryX, y, size: 9, font, color: slateText });
  page.drawText(`INR ${discountFormatted}`, { x: summaryValX - 70, y, size: 9, font, color: darkText });
  y -= 14;

  page.drawText("GST", { x: summaryX, y, size: 9, font, color: slateText });
  page.drawText(invoice.gstEnabled ? `INR ${gstFormatted}` : "Not applied", { x: summaryValX - 70, y, size: 9, font, color: darkText });
  y -= 14;

  page.drawText("Invoice total", { x: summaryX, y, size: 9, font: fontBold, color: navy });
  page.drawText(`INR ${totalFormatted}`, { x: summaryValX - 70, y, size: 9, font: fontBold, color: navy });
  y -= 14;

  if (invoice.paidPaise > 0) {
    page.drawText("Advance applied", { x: summaryX, y, size: 9, font, color: slateText });
    page.drawText(`INR ${advanceAppliedFormatted}`, { x: summaryValX - 70, y, size: 9, font, color: darkText });
    y -= 14;
  }

  y -= 10;

  // 5. Highlight Banner: BALANCE PAYABLE
  page.drawRectangle({
    x: 40,
    y: y - 36,
    width: width - 80,
    height: 42,
    color: lightBlueBg,
  });

  const balanceRupees = invoice.balancePaise / 100;
  const balanceWords = numberToIndianRupeesWords(balanceRupees);

  page.drawText("BALANCE PAYABLE", {
    x: 55,
    y: y - 16,
    size: 11,
    font: fontBold,
    color: blue,
  });
  page.drawText(balanceWords, {
    x: 55,
    y: y - 28,
    size: 8,
    font,
    color: slateText,
  });

  const balanceFormatted = `INR ${balanceRupees.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  page.drawText(balanceFormatted, {
    x: width - 200,
    y: y - 24,
    size: 18,
    font: fontBold,
    color: blue,
  });

  y -= 60;

  // 6. Payment Information & Authorised Signatory
  page.drawText("Payment information", { x: 40, y, size: 9, font: fontBold, color: navy });
  y -= 13;
  page.drawText("Bank: HDFC Bank Ltd.  ·  Account: 50200012345678  ·  IFSC: HDFC0000123", {
    x: 40,
    y,
    size: 8,
    font,
    color: slateText,
  });
  y -= 11;
  page.drawText("UPI VPA: cenexa@hdfcbank", {
    x: 40,
    y,
    size: 8,
    font,
    color: slateText,
  });

  // Authorised Signatory line
  page.drawLine({
    start: { x: width - 180, y },
    end: { x: width - 40, y },
    thickness: 0.8,
    color: lineBorder,
  });
  page.drawText("Authorised signatory", {
    x: width - 150,
    y: y - 12,
    size: 7.5,
    font,
    color: slateText,
  });

  y -= 25;

  // 7. Terms & Notes
  page.drawText("Terms and notes", { x: 40, y, size: 8, font: fontBold, color: navy });
  y -= 11;
  page.drawText("Approved payment terms and service conditions. Payment due within 14 days of invoice date.", {
    x: 40,
    y,
    size: 7.5,
    font,
    color: slateText,
  });

  // Footer: Thank you message
  page.drawText("Thank you for choosing Cenexa Systems.", {
    x: width / 2 - 80,
    y: 35,
    size: 8,
    font,
    color: slateText,
  });

  return await pdfDoc.save();
}
