import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  mod._compile(js, filename);
};

const { normalizeAdminDateRange, toBusinessTimestampBounds } = require(path.resolve('src/lib/admin-controls/date-range.ts'));
const { PAYMENT_METHOD_OPTIONS, paymentMethodLabel } = require(path.resolve('src/lib/admin-controls/payment-methods.ts'));
const { buildCsv, csvCell } = require(path.resolve('src/lib/admin-controls/csv.ts'));

const sundayIst = new Date('2026-12-06T06:30:00.000Z'); // Sunday, 12:00 Asia/Kolkata
assert.deepEqual(normalizeAdminDateRange('TODAY', sundayIst), { from: '2026-12-06', to: '2026-12-06' });
assert.deepEqual(normalizeAdminDateRange('THIS_WEEK', sundayIst), { from: '2026-11-30', to: '2026-12-06' });
assert.deepEqual(normalizeAdminDateRange('THIS_MONTH', sundayIst), { from: '2026-12-01', to: '2026-12-31' });

const mondayIst = new Date('2026-12-06T18:30:00.000Z'); // Monday, 00:00 Asia/Kolkata
assert.deepEqual(normalizeAdminDateRange('TODAY', mondayIst), { from: '2026-12-07', to: '2026-12-07' });
assert.deepEqual(normalizeAdminDateRange('THIS_WEEK', mondayIst), { from: '2026-12-07', to: '2026-12-13' });
assert.deepEqual(toBusinessTimestampBounds({ from: '2026-12-07', to: '2026-12-07' }), {
  from: '2026-12-06T18:30:00.000Z', toExclusive: '2026-12-07T18:30:00.000Z',
});
assert.deepEqual(toBusinessTimestampBounds({ from: '2024-02-29', to: '2024-02-29' }), {
  from: '2024-02-28T18:30:00.000Z', toExclusive: '2024-02-29T18:30:00.000Z',
});
assert.throws(() => normalizeAdminDateRange('CUSTOM', sundayIst, { from: '2026-12-07', to: '2026-12-06' }), /on or before/);
assert.throws(() => toBusinessTimestampBounds({ from: '2025-02-29' }), /valid calendar date/);

assert.deepEqual(PAYMENT_METHOD_OPTIONS.map((method) => method.value), ['BANK_TRANSFER', 'CASH']);
assert.equal(paymentMethodLabel('CARD'), 'Card');
assert.equal(paymentMethodLabel('CHEQUE'), 'Cheque');
const { reconcileFinancialMovements } = require(path.resolve('src/lib/data/financial-movements.ts'));
assert.deepEqual(reconcileFinancialMovements([
  { sourceId: 'p1', direction: 'INFLOW', amountPaise: 4500000, paymentMethod: 'BANK_TRANSFER', date: '2026-12-01', transactionType: 'DIRECT_INVOICE' },
  { sourceId: 'p2', direction: 'INFLOW', amountPaise: 500000, paymentMethod: 'CASH', date: '2026-12-01', transactionType: 'DIRECT_INVOICE' },
  { sourceId: 'r1', direction: 'OUTFLOW', amountPaise: 300000, paymentMethod: 'BANK_TRANSFER', date: '2026-12-02', transactionType: 'CUSTOMER_REFUND' },
  { sourceId: 'e1', direction: 'OUTFLOW', amountPaise: 500000, paymentMethod: 'BANK_TRANSFER', date: '2026-12-02', transactionType: 'EXPENSE_SETTLEMENT' },
  { sourceId: 'c1', direction: 'OUTFLOW', amountPaise: 500000, paymentMethod: 'CASH', date: '2026-12-02', transactionType: 'CONTRACTOR_PAYOUT' },
  { sourceId: 'legacy', direction: 'INFLOW', amountPaise: 100000, paymentMethod: 'CARD', date: '2026-12-02', transactionType: 'HISTORICAL' },
]), {
  bankInflowPaise: 4500000, cashInflowPaise: 500000, historicalOtherInflowPaise: 100000,
  bankOutflowPaise: 800000, cashOutflowPaise: 500000, historicalOtherOutflowPaise: 0,
  bankNetMovementPaise: 3700000, cashNetMovementPaise: 0, combinedNetMovementPaise: 3800000,
});
assert.equal(csvCell('=HYPERLINK("https://example.invalid")'), '"\'=HYPERLINK(""https://example.invalid"")"');
assert.equal(buildCsv([['a', 'b'], ['x,y', 'line\nnext']]), '"a","b"\r\n"x,y","line\nnext"');

const migration = fs.readFileSync(path.resolve('supabase/migrations/20261207000013_customer_code_format.sql'), 'utf8');
assert.match(migration, /nextval\('public\.cus_code_seq'\)/);
assert.match(migration, /lpad\(v_number::text, 3, '0'\)/i);
assert.match(migration, /Existing customer codes intact/i);

const topbar = fs.readFileSync(path.resolve('src/components/admin/admin-topbar.tsx'), 'utf8');
assert.match(topbar, /Notification/i);
assert.match(topbar, /Refresh/i);
assert.doesNotMatch(topbar, /global search|Search the admin/i);
const confirmDialog = fs.readFileSync(path.resolve('src/components/admin/confirm-action-dialog.tsx'), 'utf8');
assert.match(confirmDialog, /reason\.trim\(\)\.length >= 8/);
assert.match(confirmDialog, /role="alertdialog"/);
const invoiceCancellation = fs.readFileSync(path.resolve('supabase/migrations/20261207000014_audited_invoice_cancellation.sql'), 'utf8');
assert.match(invoiceCancellation, /REVOKE ALL ON FUNCTION public\.cancel_invoice_atomic\(uuid\) FROM PUBLIC, authenticated/i);
assert.match(invoiceCancellation, /jsonb_build_object\('reason'/i);
for (const moduleFile of [
  'src/app/admin/customers/page.tsx',
  'src/app/admin/finance/payments/page.tsx',
  'src/app/admin/finance/invoices/page.tsx',
  'src/app/admin/finance/advances/page.tsx',
  'src/app/admin/finance/expenses/page.tsx',
  'src/app/admin/finance/refunds/page.tsx',
  'src/app/admin/services/page.tsx',
  'src/app/admin/projects/page.tsx',
  'src/app/admin/management/workers/page.tsx',
]) {
  assert.match(fs.readFileSync(path.resolve(moduleFile), 'utf8'), /AdminFilterToolbar/,
    `${moduleFile} should use the shared admin toolbar`);
}

console.log('PASS: IST date boundaries, leap-day validation, preferred payment order, CSV formula safety, sequential customer-code migration, toolbar adoption, topbar controls, and reason-bearing confirmation contracts.');
