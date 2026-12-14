const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

test('analytics costs allocate shared expenses once and keep accruals distinct from settlements', () => {
  const file = path.resolve('src/lib/admin-controls/financial-cost-breakdown.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = new Module(file, module); compiled.filename = file; compiled._compile(code, file);
  const rows = compiled.exports.aggregateFinancialCostBreakdown([
    { category: 'SOFTWARE', amountPaise: 10000, paymentStatus: 'PAID', businessDivision: 'WEB_DEV', sharedWebDevPercent: 50, sharedDigitalMktPercent: 50 },
    { category: 'RENT', amountPaise: 30000, paymentStatus: 'INCURRED_UNPAID', businessDivision: 'SHARED', sharedWebDevPercent: 60, sharedDigitalMktPercent: 40 },
    { category: 'TRAVEL', amountPaise: 5000, paymentStatus: 'REVERSED', businessDivision: 'WEB_DEV', sharedWebDevPercent: 50, sharedDigitalMktPercent: 50 },
  ], 'WEB_DEV', 2500, 300);
  assert.deepEqual(rows, [
    { category: 'RENT', amountPaise: 18000 },
    { category: 'SOFTWARE', amountPaise: 10000 },
    { category: 'Payroll accrued', amountPaise: 2500 },
    { category: 'Referral commissions accrued', amountPaise: 300 },
  ]);
  assert.equal(rows.reduce((sum, row) => sum + row.amountPaise, 0), 30800);
});
