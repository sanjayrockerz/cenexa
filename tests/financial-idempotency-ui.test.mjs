import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = {
  payments: await readFile(new URL("../src/app/admin/finance/payments/page.tsx", import.meta.url), "utf8"),
  expenses: await readFile(new URL("../src/app/admin/finance/expenses/page.tsx", import.meta.url), "utf8"),
  payroll: await readFile(new URL("../src/app/admin/finance/payroll/page.tsx", import.meta.url), "utf8"),
  referrals: await readFile(new URL("../src/app/admin/management/referrals/page.tsx", import.meta.url), "utf8"),
  referralData: await readFile(new URL("../src/lib/data/referrals.ts", import.meta.url), "utf8"),
  sql: await readFile(new URL("../supabase/migrations/20261203000004_group4_financial_integrity.sql", import.meta.url), "utf8"),
  correctionSql: await readFile(new URL("../supabase/migrations/20261207000004_audited_payment_reversals_and_advance_cancellation.sql", import.meta.url), "utf8"),
  advances: await readFile(new URL("../src/app/admin/finance/advances/page.tsx", import.meta.url), "utf8"),
  advanceData: await readFile(new URL("../src/lib/data/advances.ts", import.meta.url), "utf8"),
  referralSql: await readFile(new URL("../supabase/migrations/20261207000011_idempotent_referral_payouts.sql", import.meta.url), "utf8"),
  partnerSql: await readFile(new URL("../supabase/migrations/20261207000012_idempotent_referral_partner_creation.sql", import.meta.url), "utf8"),
  workers: await readFile(new URL("../src/app/admin/management/workers/page.tsx", import.meta.url), "utf8"),
  projects: await readFile(new URL("../src/app/admin/projects/page.tsx", import.meta.url), "utf8"),
  invoiceForm: await readFile(new URL("../src/app/admin/finance/invoices/new/page.tsx", import.meta.url), "utf8"),
  phase6Sql: await readFile(new URL("../supabase/migrations/20261224000000_project_payment_workflow.sql", import.meta.url), "utf8"),
};

for (const name of ["expenses", "payroll"]) {
  assert.match(files[name], /RequestKey\.current \|\| \(.*RequestKey\.current = crypto\.randomUUID\(\)\)/,
    `${name} should reuse an idempotency key after a retry`);
  assert.match(files[name], /RequestKey\.current = null;/,
    `${name} should rotate the request key after confirmed persistence`);
}
assert.match(files.payments, /recordKey\.current \|\| \(recordKey\.current = crypto\.randomUUID\(\)\)/,
  "project payment retries should reuse an idempotency key");
assert.match(files.payments, /recordKey\.current = null;/,
  "the key rotates only after a confirmed payment");
assert.match(files.phase6Sql, /record_project_payment_atomic[\s\S]*?pg_advisory_xact_lock/,
  "project payments should be serialized at the database");

assert.match(files.referrals, /payoutRequestKey\.current \|\| \(payoutRequestKey\.current = crypto\.randomUUID\(\)\)/,
  "referral payout should retain the same key on retry");
assert.match(files.referralData, /p_idempotency_key: idempotencyKey \|\| null/,
  "referral payout idempotency key should reach the database function");
assert.match(files.referralSql, /referral_payouts_idempotency_key_uidx[\s\S]*?perform pg_advisory_xact_lock/i,
  "referral payouts must be idempotent and serialized in the database");
assert.match(files.partnerSql, /referral_partners_idempotency_key_uidx/,
  "referral partner creation must be protected against duplicate retries");
assert.match(files.advances, /getProjectPaymentContext/,
  "advance details use actual project payment history");
assert.match(files.advanceData, /correct_duplicate_advance_atomic/,
  "advance correction must use the audited atomic correction RPC");
assert.match(files.correctionSql, /advance has invoice allocations and cannot be cancelled/i,
  "duplicate correction must reject an allocated advance");
assert.match(files.correctionSql, /preserved_payment_row/i,
  "duplicate correction must preserve payment history");

assert.match(files.sql, /payments_idempotency_key_uidx[\s\S]*?where idempotency_key is not null/i,
  "payment idempotency must be enforced by a database unique index");
assert.match(files.workers, /setCompensationArrangement\("PRESERVE"\)/,
  "editing a worker must preserve the existing arrangement instead of guessing salaried");
assert.match(files.workers, /setProjectCompensationRupees\(w\.compensation\.projectRatePaise \/ 100\)/,
  "worker edits must load the existing project compensation amount");
assert.match(files.workers, /compensationArrangement === "PRESERVE" \? \{\} : \{ compensation:/,
  "ordinary worker profile edits must omit compensation writes");
assert.match(files.projects, /creationInFlight\.current\) return/,
  "rapid project form submissions must be blocked synchronously");
assert.match(files.projects, /creationKey\.current \|\| \(creationKey\.current = crypto\.randomUUID\(\)\)/,
  "project retries must reuse the same request key until the form is reopened");
assert.match(files.invoiceForm, /submitLock\.current\) return/,
  "rapid invoice submissions must be blocked synchronously");
assert.match(files.invoiceForm, /idempotencyKey: invoiceRequestKey\.current \|\| \(invoiceRequestKey\.current = crypto\.randomUUID\(\)\)/,
  "invoice creation retries must carry a stable request key to the server action");
console.log("PASS: Payment, expense, payroll and referral payout retries retain stable request keys; DB idempotency protects payments and referral payouts.");
