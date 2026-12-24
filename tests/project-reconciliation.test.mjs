import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  mod._compile(js, filename);
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === '@/lib/admin-controls/project-reconciliation') return originalRequire.call(this, path.resolve('src/lib/admin-controls/project-reconciliation.ts'));
  return originalRequire.call(this, request);
};
const { reconcileProjectBilling } = require(path.resolve('src/lib/admin-controls/project-reconciliation.ts'));

const invoice = (id, totalPaise, balancePaise = totalPaise, invoiceType = 'TAX_INVOICE', status = 'PENDING') => ({ id, invoiceType, status, totalPaise, balancePaise });
const receipt = (id, amountPaise, invoiceId, advanceId) => ({ id, amountPaise, invoiceId, advanceId });
const base = {
  projectId: 'project-a', contractValuePaise: 1_000_000,
  invoices: [invoice('invoice-1', 600_000, 0), invoice('invoice-2', 300_000, 0)],
  payments: [receipt('advance-receipt', 400_000, undefined, 'advance-a'), receipt('payment-2', 300_000, 'invoice-1'), receipt('payment-3', 300_000, 'invoice-2')],
  advances: [{ id: 'advance-a', receivedPaise: 400_000 }],
  refunds: [],
  allocations: [{ advanceId: 'advance-a', invoiceProjectId: 'project-a', amountPaise: 400_000 }],
};

const settled = reconcileProjectBilling(base);
assert.equal(settled.receivedPaise, 1_000_000, 'advance plus two payments count as exactly three actual receipts');
assert.equal(settled.remainingProjectPaise, 0);
assert.equal(settled.fullyReconciled, true);
assert.equal(settled.appliedAdvancePaise, 400_000);
assert.equal(settled.unappliedAdvancePaise, 0);

const repeatedAdvanceAllocation = reconcileProjectBilling({ ...base, allocations: [...base.allocations, { advanceId: 'advance-a', invoiceProjectId: 'project-a', amountPaise: 1 }], payments: base.payments });
assert.equal(repeatedAdvanceAllocation.receivedPaise, 1_000_000, 'allocating an advance does not create another cash receipt');

const separateProjectAllocation = reconcileProjectBilling({
  ...base,
  allocations: [{ advanceId: 'advance-a', invoiceProjectId: 'project-b', amountPaise: 400_000 }],
});
assert.equal(separateProjectAllocation.appliedAdvancePaise, 0, 'another project’s invoice is not treated as this project’s advance allocation');
assert.equal(separateProjectAllocation.allocatedOutsideProjectPaise, 400_000);
assert.equal(separateProjectAllocation.fullyReconciled, false);

const refund = reconcileProjectBilling({
  ...base,
  invoices: [invoice('invoice-1', 600_000, 100_000), invoice('invoice-2', 300_000, 0)],
  refunds: [{ invoiceId: 'invoice-1', refundAmountPaise: 100_000, refundMode: 'BANK_TRANSFER', status: 'PROCESSED' }],
});
assert.equal(refund.receivedPaise, 900_000);
assert.equal(refund.remainingProjectPaise, 100_000);
assert.equal(refund.fullyReconciled, false);

const advanceDocumentOnly = reconcileProjectBilling({ ...base, invoices: [invoice('advance-doc', 400_000, 0, 'ADVANCE_INVOICE')], payments: [], advances: [{ id: 'advance-a', receivedPaise: 400_000 }], allocations: [] });
assert.equal(advanceDocumentOnly.normalInvoiceTotalPaise, 0, 'advance documents are not counted as ordinary invoice revenue');
assert.equal(advanceDocumentOnly.receivedPaise, 400_000);
assert.equal(advanceDocumentOnly.unappliedAdvancePaise, 400_000);
assert.equal(advanceDocumentOnly.fullyReconciled, false);

const projectSettlements = reconcileProjectBilling({
  projectId: 'project-a', contractValuePaise: 1_000_000,
  invoices: [], advances: [{ id: 'advance-a', receivedPaise: 500_000 }],
  payments: [
    { id: 'advance', projectId: 'project-a', advanceId: 'advance-a', amountPaise: 500_000 },
    { id: 'settlement-1', projectId: 'project-a', amountPaise: 300_000 },
    { id: 'settlement-2', projectId: 'project-a', amountPaise: 200_000 },
  ],
  refunds: [], allocations: [],
});
assert.equal(projectSettlements.receivedPaise, 1_000_000, 'project settlements count once alongside the advance');
assert.equal(projectSettlements.remainingProjectPaise, 0);
assert.equal(projectSettlements.fullyReconciled, false, 'unapplied advance still requires invoice reconciliation');

console.log('PASS: project reconciliation separates contract value, issued invoices, advance receipt, direct payment, allocation, refund, and cross-project allocation.');
