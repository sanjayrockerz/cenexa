import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration = fs.readFileSync('supabase/migrations/20261214000002_atomic_invoice_issuance_numbers.sql', 'utf8');
const phase5Migration = fs.readFileSync('supabase/migrations/20261223210000_financial_year_invoice_numbering.sql', 'utf8');
const invoiceData = fs.readFileSync('src/lib/data/invoices.ts', 'utf8');

assert.match(migration, /create_invoice_with_issued_number_atomic/);
assert.match(migration, /create table if not exists public\.invoice_number_sequences/);
assert.match(migration, /create or replace function public\.next_issued_invoice_number\(p_year integer\)/);
assert.match(migration, /on conflict \(invoice_year\) do update/);
assert.match(migration, /last_sequence = public\.invoice_number_sequences\.last_sequence \+ 1/);
assert.match(migration, /'INV-' \|\| p_year::text \|\| '-' \|\| lpad/);
assert.match(migration, /values \(v_year, greatest\(v_sequence_value, v_historical_max\)\)/);
assert.match(migration, /v_invoice\.status <> 'DRAFT'/);
assert.match(migration, /for update/);
assert.match(migration, /issue_draft_invoice_atomic/);
assert.match(migration, /grant execute on function public\.create_invoice_with_issued_number_atomic[\s\S]*to authenticated/);
assert.match(migration, /grant execute on function public\.issue_draft_invoice_atomic[\s\S]*to authenticated/);
assert.match(migration, /revoke all on function public\.create_invoice_atomic[\s\S]*authenticated/);
assert.match(migration, /DRAFT-OCC-/);
assert.match(invoiceData, /rpc\("create_invoice_with_issued_number_atomic"/);
assert.match(invoiceData, /rpc\("issue_draft_invoice_atomic"/);
assert.doesNotMatch(invoiceData, /generateNextCode\(supabase, "invoices"/);
assert.match(phase5Migration, /next_financial_year_invoice_number/);
assert.match(phase5Migration, /v_year - case when v_month < 4 then 1 else 0 end/);
assert.match(phase5Migration, /'CEN\/INV\/' \|\| right\(v_fy_start::text, 2\) \|\| right\(\(v_fy_start \+ 1\)::text, 2\)/);
assert.match(phase5Migration, /next_financial_year_invoice_number\(v_invoice\.issue_date\)/);
assert.match(phase5Migration, /next_financial_year_invoice_number\(\(p_invoice->>'issue_date'\)::date\)/);
assert.match(phase5Migration, /Existing issued and cancelled references remain immutable/);

console.log('PASS: Invoice create and draft issue now delegate numbering to the sequence-backed atomic RPC contract.');
