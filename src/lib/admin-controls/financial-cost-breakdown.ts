export interface ExpenseCostRow {
  category: string;
  amountPaise: number;
  paymentStatus: string;
  businessDivision: string;
  sharedWebDevPercent: number;
  sharedDigitalMktPercent: number;
}

export function aggregateFinancialCostBreakdown(
  expenses: readonly ExpenseCostRow[],
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT",
  payrollAccruedPaise: number,
  referralAccruedPaise: number,
) {
  const categories = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.paymentStatus === "REVERSED") continue;
    const amountPaise = division === "COMBINED" || expense.businessDivision !== "SHARED"
      ? expense.amountPaise
      : Math.round(expense.amountPaise * (division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent) / 100);
    categories.set(expense.category, (categories.get(expense.category) || 0) + amountPaise);
  }
  return [
    ...[...categories.entries()].map(([category, amountPaise]) => ({ category, amountPaise })),
    { category: "Payroll accrued", amountPaise: payrollAccruedPaise },
    { category: "Referral commissions accrued", amountPaise: referralAccruedPaise },
  ].filter((row) => row.amountPaise !== 0).sort((a, b) => Math.abs(b.amountPaise) - Math.abs(a.amountPaise));
}
