export interface AdvanceSummaryRow {
  status: string;
  total_order_value_paise: number | string | null;
  received_paise: number | string | null;
  balance_paise: number | string | null;
}

/** Matches the advance cards' as-of semantics while excluding cancelled orders. */
export function summarizeAdvanceRows(rows: AdvanceSummaryRow[]) {
  return rows.reduce((totals, row) => {
    const status = row.status.toUpperCase();
    if (status !== "CANCELLED" && status !== "SETTLED") totals.orderValuePaise += Number(row.total_order_value_paise || 0);
    if (status !== "CANCELLED") totals.receivedPaise += Number(row.received_paise || 0);
    if (status !== "CANCELLED" && status !== "SETTLED") totals.balancePaise += Number(row.balance_paise || 0);
    return totals;
  }, { orderValuePaise: 0, receivedPaise: 0, balancePaise: 0 });
}
