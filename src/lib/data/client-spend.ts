import { ClientSpendEntity } from "@/types/admin";
import { INITIAL_CLIENT_SPENDS } from "./master-data-fixtures";
import { recordAudit } from "./audit";

const inMemoryClientSpends: ClientSpendEntity[] = [...INITIAL_CLIENT_SPENDS];
let spendCounter = 103;

export async function getClientSpends(): Promise<ClientSpendEntity[]> {
  return inMemoryClientSpends;
}

export async function recordClientSpend(
  input: Omit<ClientSpendEntity, "id" | "spendCode" | "status" | "createdAt">
): Promise<ClientSpendEntity> {
  const code = `CSP-${spendCounter++}`;
  const newSpend: ClientSpendEntity = {
    ...input,
    id: `csp-${Date.now()}`,
    spendCode: code,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  inMemoryClientSpends.unshift(newSpend);

  await recordAudit({
    action: "CLIENT_SPEND_RECORDED",
    entityType: "FINANCE",
    entityId: newSpend.id,
    metadata: {
      spendCode: code,
      amountPaise: input.amountPaise ?? input.amountSpentPaise ?? 0,
      fundingType: input.fundingType,
    },
  });

  return newSpend;
}

export async function markSpendReBilled(
  spendId: string,
  invoiceNumber: string
): Promise<ClientSpendEntity | null> {
  const item = inMemoryClientSpends.find((s) => s.id === spendId);
  if (!item) return null;

  item.status = "RE_BILLED";
  item.reBilledInvoiceNumber = invoiceNumber;

  await recordAudit({
    action: "CLIENT_SPEND_REBILLED",
    entityType: "FINANCE",
    entityId: spendId,
    metadata: { invoiceNumber },
  });

  return item;
}
