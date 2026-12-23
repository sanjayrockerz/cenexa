import assert from "node:assert/strict";
import fs from "node:fs";

const auth = fs.readFileSync("src/lib/auth/require-admin.ts", "utf8");
const invoices = fs.readFileSync("src/lib/data/invoices.ts", "utf8");
const payments = fs.readFileSync("src/lib/data/payments.ts", "utf8");
const advances = fs.readFileSync("src/lib/data/advances.ts", "utf8");
const emi = fs.readFileSync("src/lib/data/credit-emi.ts", "utf8");

assert.match(auth, /createAuthenticatedClient\(\)/);
assert.match(auth, /return \{ session, supabase, rpcSupabase \}/);

for (const [source, functionNames] of [
  [invoices, [
    "create_invoice_with_payment_schedule_atomic",
    "create_invoice_with_issued_number_atomic",
    "issue_draft_invoice_atomic",
    "cancel_invoice_atomic",
  ]],
  [payments, ["record_invoice_schedule_payment_atomic", "record_payment_atomic"]],
  [advances, [
    "create_advance_order_atomic",
    "correct_duplicate_advance_atomic",
    "settle_advance_instalment_atomic",
    "allocate_advance_to_invoice_atomic",
  ]],
  [emi, [
    "generate_emi_instalment_invoice_atomic",
    "record_payment_atomic",
    "mark_emi_instalment_paid_atomic",
    "amend_emi_schedule_atomic",
  ]],
]) {
  for (const functionName of functionNames) {
    const rpcCall = new RegExp(`rpcSupabase[\\s\\S]{0,250}?\\.rpc\\([\"']${functionName}[\"']`);
    assert.ok(rpcCall.test(source), `${functionName} must carry the authenticated administrator JWT`);
  }
}

assert.match(emi, /createEmiPlan[\s\S]*New EMI plans have been retired/);
assert.doesNotMatch(emi, /rpcSupabase[\s\S]{0,250}?\.rpc\(["']create_emi_plan_atomic["']/);

console.log("PASS: guarded financial RPCs use the cookie-authenticated administrator client; new EMI creation has no active RPC path.");
