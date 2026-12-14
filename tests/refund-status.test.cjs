const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

test('financial summaries count processed refunds and preserve historical records', () => {
  const file = path.resolve('src/lib/admin-controls/refund-status.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const compiled = new Module(file, module); compiled.filename = file; compiled._compile(code, file);
  const rows = [{ status: 'PROCESSED', amount: 1200 }, { status: 'CANCELLED', amount: 9000 }, { status: 'PROCESSED', amount: 350 }];
  const result = compiled.exports.processedRefunds(rows);
  assert.equal(result.reduce((sum, row) => sum + row.amount, 0), 1550);
  assert.equal(result.length, 2);
  assert.equal(rows.length, 3);
  assert.equal(rows[1].status, 'CANCELLED');
  assert.equal(compiled.exports.validatedRefundStatus('PROCESSED'), 'PROCESSED');
  assert.equal(compiled.exports.validatedRefundStatus('CANCELLED'), 'CANCELLED');
  assert.throws(() => compiled.exports.validatedRefundStatus(null), /invalid status/);
  assert.throws(() => compiled.exports.validatedRefundStatus('PENDING'), /invalid status/);
});
