import { paymentMovementCategory, type PaymentMovementCategory } from "../admin-controls/payment-methods";

export interface FinancialMovementInput {
  sourceId: string;
  direction: "INFLOW" | "OUTFLOW";
  amountPaise: number;
  paymentMethod?: string | null;
  date: string;
  businessDivision?: string | null;
  transactionType: string;
  customerId?: string | null;
  isReversed?: boolean;
  isActual?: boolean;
}

export interface FinancialMovement extends FinancialMovementInput { category: PaymentMovementCategory; }

export interface ReconciledMovementTotals {
  bankInflowPaise: number; cashInflowPaise: number; historicalOtherInflowPaise: number;
  bankOutflowPaise: number; cashOutflowPaise: number; historicalOtherOutflowPaise: number;
  bankNetMovementPaise: number; cashNetMovementPaise: number; combinedNetMovementPaise: number;
}

export function toFinancialMovement(input: FinancialMovementInput): FinancialMovement | null {
  if (!input.sourceId || input.amountPaise <= 0 || input.isReversed || input.isActual === false) return null;
  return { ...input, category: paymentMovementCategory(input.paymentMethod) };
}

export function reconcileFinancialMovements(inputs: FinancialMovementInput[]): ReconciledMovementTotals {
  const movements = inputs.map(toFinancialMovement).filter((movement): movement is FinancialMovement => Boolean(movement));
  const total = (category: PaymentMovementCategory, direction: FinancialMovement["direction"]) => movements.filter((m) => m.category === category && m.direction === direction).reduce((sum, m) => sum + m.amountPaise, 0);
  const bankInflowPaise = total("DIGITAL", "INFLOW");
  const cashInflowPaise = total("CASH", "INFLOW");
  const historicalOtherInflowPaise = total("HISTORICAL_OTHER", "INFLOW");
  const bankOutflowPaise = total("DIGITAL", "OUTFLOW");
  const cashOutflowPaise = total("CASH", "OUTFLOW");
  const historicalOtherOutflowPaise = total("HISTORICAL_OTHER", "OUTFLOW");
  const bankNetMovementPaise = bankInflowPaise - bankOutflowPaise;
  const cashNetMovementPaise = cashInflowPaise - cashOutflowPaise;
  return { bankInflowPaise, cashInflowPaise, historicalOtherInflowPaise, bankOutflowPaise, cashOutflowPaise, historicalOtherOutflowPaise, bankNetMovementPaise, cashNetMovementPaise, combinedNetMovementPaise: bankNetMovementPaise + cashNetMovementPaise + historicalOtherInflowPaise - historicalOtherOutflowPaise };
}
