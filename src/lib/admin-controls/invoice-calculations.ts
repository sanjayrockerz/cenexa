export type InvoiceDiscountType = "NONE" | "FLAT_RUPEE" | "PERCENTAGE";
export type InvoiceLineForCalculation = {
  ratePaise: number;
  quantity: number;
  discountType?: InvoiceDiscountType;
  discountValue?: number;
};

export function calculateInvoiceAmounts<TLine extends InvoiceLineForCalculation>(
  lines: readonly TLine[],
  invoiceDiscountType: InvoiceDiscountType = "NONE",
  invoiceDiscountValue = 0,
  gstEnabled = false,
  gstType: "INTRA_STATE" | "INTER_STATE" = "INTRA_STATE",
  gstRatePercent = 18,
) {
  if (!lines.length) throw new Error("Add at least one invoice service.");
  if (!Number.isFinite(invoiceDiscountValue) || invoiceDiscountValue < 0) throw new Error("Invoice discount must be zero or greater.");
  if (!Number.isFinite(gstRatePercent) || gstRatePercent < 0 || gstRatePercent > 28) throw new Error("GST rate must be between 0% and 28%.");

  const computedItems = lines.map((line) => {
    if (!Number.isSafeInteger(line.ratePaise) || line.ratePaise < 0) throw new Error("Service rates must be valid paise values.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) throw new Error("Service quantity must be a positive whole number.");
    const grossPaise = line.ratePaise * line.quantity;
    if (!Number.isSafeInteger(grossPaise)) throw new Error("Service line amount is too large.");
    const lineDiscountType = line.discountType || "NONE";
    const lineDiscountValue = line.discountValue || 0;
    if (!Number.isFinite(lineDiscountValue) || lineDiscountValue < 0) throw new Error("Line discount must be zero or greater.");
    if (lineDiscountType === "PERCENTAGE" && lineDiscountValue > 100) throw new Error("Line percentage discount cannot exceed 100%.");
    const requestedDiscount = lineDiscountType === "FLAT_RUPEE"
      ? Math.round(lineDiscountValue * 100)
      : lineDiscountType === "PERCENTAGE"
        ? Math.round(grossPaise * lineDiscountValue / 100)
        : 0;
    if (requestedDiscount > grossPaise) throw new Error("Line discount exceeds its service amount.");
    return { ...line, discountPaise: requestedDiscount, amountPaise: grossPaise - requestedDiscount } as TLine & { discountPaise: number; amountPaise: number };
  });

  const subtotalPaise = computedItems.reduce((sum, line) => sum + line.amountPaise, 0);
  const requestedInvoiceDiscount = invoiceDiscountType === "FLAT_RUPEE"
    ? Math.round(invoiceDiscountValue * 100)
    : invoiceDiscountType === "PERCENTAGE"
      ? Math.round(subtotalPaise * invoiceDiscountValue / 100)
      : 0;
  if (invoiceDiscountType === "PERCENTAGE" && invoiceDiscountValue > 100) throw new Error("Invoice percentage discount cannot exceed 100%.");
  if (requestedInvoiceDiscount > subtotalPaise) throw new Error("Invoice discount exceeds the invoice subtotal.");
  const discountPaise = Math.min(subtotalPaise, requestedInvoiceDiscount);
  const taxablePaise = subtotalPaise - discountPaise;
  const totalTaxPaise = gstEnabled ? Math.round(taxablePaise * gstRatePercent / 100) : 0;
  const cgstPaise = gstEnabled && gstType === "INTRA_STATE" ? Math.floor(totalTaxPaise / 2) : 0;
  const sgstPaise = gstEnabled && gstType === "INTRA_STATE" ? totalTaxPaise - cgstPaise : 0;
  const igstPaise = gstEnabled && gstType === "INTER_STATE" ? totalTaxPaise : 0;
  const totalPaise = taxablePaise + totalTaxPaise;
  if (!Number.isSafeInteger(totalPaise)) throw new Error("Invoice total is too large to store safely.");
  return { computedItems, subtotalPaise, discountPaise, taxablePaise, cgstPaise, sgstPaise, igstPaise, totalTaxPaise, totalPaise };
}
