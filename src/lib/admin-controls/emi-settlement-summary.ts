export interface EmiSettlementSummaryInput {
  downPaymentPaise: number;
  instalments: Array<{ amountPaise: number; status: string }>;
}

/** A configured initial amount is not proof of receipt. Only paid instalments count as recorded collections. */
export function summarizeEmiSettlement(input: EmiSettlementSummaryInput) {
  return {
    recordedInstalmentsPaise: input.instalments
      .filter((instalment) => instalment.status === "PAID")
      .reduce((sum, instalment) => sum + instalment.amountPaise, 0),
    scheduledRemainingPaise: input.instalments
      .filter((instalment) => instalment.status !== "PAID")
      .reduce((sum, instalment) => sum + instalment.amountPaise, 0),
    initialAmountReceiptNotLinkedPaise: input.downPaymentPaise,
  };
}
