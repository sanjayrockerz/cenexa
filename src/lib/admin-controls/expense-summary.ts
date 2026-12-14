import type { ExtendedExpenseEntity } from "@/lib/data/expenses";

export type ExpenseSummaryDivision = "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";

export function summarizeExpenses(rows: ExtendedExpenseEntity[], division: ExpenseSummaryDivision = "COMBINED") {
  return rows.reduce((summary, expense) => {
    if (expense.paymentStatus === "REVERSED") return summary;
    const allocation = (amount: number) => {
      if (division === "COMBINED" || expense.businessDivision !== "SHARED") return amount;
      const percent = division === "WEB_DEV" ? expense.sharedWebDevPercent : expense.sharedDigitalMktPercent;
      return Math.round(amount * percent / 100);
    };
    const incurred = allocation(expense.amountPaise);
    const paid = allocation(expense.paidPaise);
    summary.incurredPaise += incurred;
    summary.paidPaise += paid;
    summary.payablePaise += Math.max(0, incurred - paid);
    return summary;
  }, { incurredPaise: 0, paidPaise: 0, payablePaise: 0 });
}
