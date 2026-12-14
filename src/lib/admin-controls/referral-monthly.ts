export interface ReferralMonthlySummary {
  month: string;
  earnedPaise: number;
  paidPaise: number;
}

/** Period activity only. A payout month does not identify which earning it settled. */
export function aggregateReferralMonthlyActivity(
  commissions: ReadonlyArray<{ amount_paise: number; event_type: string; event_date: string }>,
  payouts: ReadonlyArray<{ amount_paise: number; payout_date: string }>,
): ReferralMonthlySummary[] {
  const months = new Map<string, { earnedPaise: number; paidPaise: number }>();
  for (const row of commissions) {
    const month = String(row.event_date).slice(0, 7);
    const current = months.get(month) || { earnedPaise: 0, paidPaise: 0 };
    current.earnedPaise += row.event_type === "REVERSAL_ADJUSTMENT" ? -Number(row.amount_paise || 0) : Number(row.amount_paise || 0);
    months.set(month, current);
  }
  for (const row of payouts) {
    const month = String(row.payout_date).slice(0, 7);
    const current = months.get(month) || { earnedPaise: 0, paidPaise: 0 };
    current.paidPaise += Number(row.amount_paise || 0);
    months.set(month, current);
  }
  return [...months.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, values]) => ({ month, ...values }));
}
