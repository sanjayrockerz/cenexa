import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(file, 'utf8');
const sidebar = read('src/components/admin/admin-sidebar.tsx');
const invoiceModal = read('src/components/admin/billing/create-invoice-modal.tsx');
const invoiceWorkspace = read('src/app/admin/finance/invoices/new/page.tsx');
const createData = read('src/lib/data/credit-emi.ts');
const migration = read('supabase/migrations/20261223190000_retire_new_emi_plans.sql');
const oldRoute = read('src/app/admin/finance/credit-emi/page.tsx');
const payments = read('src/app/admin/finance/payments/page.tsx');

assert.doesNotMatch(sidebar, /href:\s*["']\/admin\/finance\/credit-emi/);
assert.doesNotMatch(invoiceModal, /value=["']EMI["']/);
assert.doesNotMatch(invoiceWorkspace, /EMI \/ Instalment payments/);
assert.match(createData, /createEmiPlan[\s\S]*New EMI plans have been retired/);
assert.match(migration, /before insert on public\.emi_plans/);
assert.match(migration, /retire_new_emi_invoice/);
assert.match(oldRoute, /redirect\("\/admin\/finance\/payments"\)/);
assert.match(payments, /EMI_INSTALLMENT/); // existing obligations remain settleable
console.log('PASS: new EMI creation is retired while existing payment settlement remains available.');
