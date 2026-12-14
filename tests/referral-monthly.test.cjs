const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

test('referral activity keeps earnings and payouts in their recorded months without inventing monthly debt', () => {
  const file = path.resolve('src/lib/admin-controls/referral-monthly.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = new Module(file, module); compiled.filename = file; compiled._compile(code, file);
  const summary = compiled.exports.aggregateReferralMonthlyActivity(
    [{ event_date: '2026-01-04', event_type: 'ACCRUAL', amount_paise: 10000 }, { event_date: '2026-02-03', event_type: 'REVERSAL_ADJUSTMENT', amount_paise: 1000 }],
    [{ payout_date: '2026-02-04', amount_paise: 9000 }],
  );
  assert.deepEqual(summary, [{ month: '2026-02', earnedPaise: -1000, paidPaise: 9000 }, { month: '2026-01', earnedPaise: 10000, paidPaise: 0 }]);
  assert.equal(summary.some((row) => 'pendingPaise' in row), false);
});
