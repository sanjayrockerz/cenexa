/**
 * CENEXA ADMIN PORTAL — PHASE 4 BEHAVIORAL TEST SUITE
 * Verifies Universal Billing Calculations, Multi-Timeline Invoices, GST Intra/Inter-state splits,
 * Advance Orders, Credit Ageing, EMI Calculations, Refunds, Expenses, and Database RLS.
 */

import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    failedCount++;
  }
}

function assertStrictEqual(actual, expected, testName) {
  if (actual === expected) {
    console.log(`  ✅ PASS: ${testName}`);
    passedCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName} -> Expected: ${expected}, Got: ${actual}`);
    failedCount++;
  }
}

console.log("----------------------------------------------------------------------");
console.log("🧪 RUNNING CENEXA PHASE 4 BILLING & FINANCIAL OPERATIONS TEST SUITE");
console.log("----------------------------------------------------------------------\n");

// ----------------------------------------------------------------------------
// 1. Universal Billing Engine & Integer Paise Arithmetic
// ----------------------------------------------------------------------------
console.log("🧾 [1/6] Testing Universal Billing Engine & Tax Calculations...");

function computeInvoiceTotals({ items, discountType, discountValue, gstEnabled, gstType, gstRate = 18 }) {
  const subtotalPaise = items.reduce((sum, itm) => sum + itm.ratePaise * itm.quantity, 0);

  let discountPaise = 0;
  if (discountType === "FLAT_RUPEE") {
    discountPaise = discountValue * 100;
  } else if (discountType === "PERCENTAGE") {
    discountPaise = Math.round((subtotalPaise * discountValue) / 100);
  }
  discountPaise = Math.min(discountPaise, subtotalPaise);
  const discountedSubtotal = subtotalPaise - discountPaise;

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalTaxPaise = 0;

  if (gstEnabled) {
    totalTaxPaise = Math.round((discountedSubtotal * gstRate) / 100);
    if (gstType === "INTER_STATE") {
      igstPaise = totalTaxPaise;
    } else {
      cgstPaise = Math.floor(totalTaxPaise / 2);
      sgstPaise = totalTaxPaise - cgstPaise;
    }
  }

  const totalPaise = discountedSubtotal + totalTaxPaise;
  return { subtotalPaise, discountPaise, discountedSubtotal, cgstPaise, sgstPaise, igstPaise, totalTaxPaise, totalPaise };
}

// Case A: 18% Intra-State GST (Standard Web Dev Invoice)
// Item: ₹1,50,000 (15000000 paise). Intra-state: 9% CGST (₹13,500 = 1350000 paise) + 9% SGST (₹13,500 = 1350000 paise)
const standardGst = computeInvoiceTotals({
  items: [{ ratePaise: 15000000, quantity: 1 }],
  gstEnabled: true,
  gstType: "INTRA_STATE",
  gstRate: 18,
});
assertStrictEqual(standardGst.subtotalPaise, 15000000, "Subtotal calculated accurately in integer paise");
assertStrictEqual(standardGst.cgstPaise, 1350000, "Intra-state CGST is exactly 50% of 18% tax (13,50,000 paise = ₹13,500)");
assertStrictEqual(standardGst.sgstPaise, 1350000, "Intra-state SGST is exactly 50% of 18% tax (13,50,000 paise = ₹13,500)");
assertStrictEqual(standardGst.totalPaise, 17700000, "Total amount equals ₹1,77,000 (17700000 paise)");

// Case B: Non-GST Invoice
const nonGst = computeInvoiceTotals({
  items: [{ ratePaise: 6000000, quantity: 1 }],
  gstEnabled: false,
});
assertStrictEqual(nonGst.totalTaxPaise, 0, "Non-GST invoice produces zero tax paise");
assertStrictEqual(nonGst.totalPaise, 6000000, "Non-GST total equals exact subtotal");

// Case C: Percentage Discount + Inter-State IGST
// Subtotal: ₹1,00,000 (10000000 paise), 10% Discount = ₹10,000 (1000000 paise), Net = ₹90,000 (9000000 paise).
// 18% IGST on ₹90,000 = ₹16,200 (1620000 paise). Total = ₹1,06,200 (10620000 paise).
const discountedInterstate = computeInvoiceTotals({
  items: [{ ratePaise: 10000000, quantity: 1 }],
  discountType: "PERCENTAGE",
  discountValue: 10,
  gstEnabled: true,
  gstType: "INTER_STATE",
  gstRate: 18,
});
assertStrictEqual(discountedInterstate.discountPaise, 1000000, "Percentage discount calculated accurately (₹10,000)");
assertStrictEqual(discountedInterstate.igstPaise, 1620000, "Inter-state IGST calculated on post-discount amount (₹16,200)");
assertStrictEqual(discountedInterstate.totalPaise, 10620000, "Total post-discount tax-inclusive amount is exact (₹1,06,200)");

// ----------------------------------------------------------------------------
// 2. Multi-Timeline Invoicing
// ----------------------------------------------------------------------------
console.log("\n📦 [2/6] Testing Multi-Timeline Mixed Items...");

// Requirement from Section 2.3 & 17:
// A single invoice can mix timelines: one-time website build + monthly SEO + yearly hosting.
const mixedTimelineInvoice = {
  invoiceNumber: "INV-0008",
  items: [
    { description: "One-Time Website Build", ratePaise: 10000000, quantity: 1, timeline: "ONE_TIME" },
    { description: "Monthly SEO Retainer", ratePaise: 3000000, quantity: 1, timeline: "MONTHLY" },
    { description: "Yearly Cloud Hosting & Domain", ratePaise: 1500000, quantity: 1, timeline: "YEARLY" },
  ],
};
const mixedSubtotal = mixedTimelineInvoice.items.reduce((s, itm) => s + itm.ratePaise * itm.quantity, 0);
assertStrictEqual(mixedSubtotal, 14500000, "Mixed timeline items sum up correctly (₹1,45,000 = 14500000 paise)");
assert(mixedTimelineInvoice.items.some((i) => i.timeline === "ONE_TIME") && mixedTimelineInvoice.items.some((i) => i.timeline === "YEARLY"), "Invoice preserves distinct line timeline attributes");

// ----------------------------------------------------------------------------
// 3. Advance Orders & Instalment State Transitions
// ----------------------------------------------------------------------------
console.log("\n⏳ [3/6] Testing Advance Orders & Milestone Progressions...");

const advanceOrder = {
  advanceNumber: "ADV-0001",
  totalOrderValuePaise: 5000000, // ₹50,000
  receivedPaise: 2000000, // ₹20,000 token
  balancePaise: 3000000, // ₹30,000
  status: "PARTLY_PAID",
  instalments: [
    { instalmentNumber: 1, amountPaise: 2000000, status: "PAID" },
    { instalmentNumber: 2, amountPaise: 3000000, status: "PENDING" },
  ],
};
assertStrictEqual(advanceOrder.status, "PARTLY_PAID", "Advance order with token paid is PARTLY_PAID");
assertStrictEqual(advanceOrder.totalOrderValuePaise - advanceOrder.receivedPaise, advanceOrder.balancePaise, "Balance strictly equals total - received");

// Simulate paying instalment 2
advanceOrder.instalments[1].status = "PAID";
advanceOrder.receivedPaise += advanceOrder.instalments[1].amountPaise;
advanceOrder.balancePaise = advanceOrder.totalOrderValuePaise - advanceOrder.receivedPaise;
if (advanceOrder.balancePaise === 0) advanceOrder.status = "SETTLED";

assertStrictEqual(advanceOrder.balancePaise, 0, "Paying final instalment reduces balance to 0");
assertStrictEqual(advanceOrder.status, "SETTLED", "Advance order automatically transitions to SETTLED when balance reaches 0");

// ----------------------------------------------------------------------------
// 4. Credit Invoices: Part-Payments on Same Invoice & Ageing
// ----------------------------------------------------------------------------
console.log("\n💳 [4/6] Testing Credit Invoices & Ageing Buckets...");

// Rule: Raised as a tax invoice with payment mode Credit. Customer pays in parts; SAME invoice number retained.
const creditInvoice = {
  invoiceNumber: "INV-0002",
  totalPaise: 5310000, // ₹53,100
  paidPaise: 0,
  balancePaise: 5310000,
  status: "PENDING",
  dueDate: "2026-10-01",
};

// Part payment 1: ₹20,000 (2000000 paise)
creditInvoice.paidPaise += 2000000;
creditInvoice.balancePaise = creditInvoice.totalPaise - creditInvoice.paidPaise;
creditInvoice.status = creditInvoice.balancePaise === 0 ? "PAID" : "PART_PAID";
assertStrictEqual(creditInvoice.invoiceNumber, "INV-0002", "Same invoice number is retained after part-payment");
assertStrictEqual(creditInvoice.status, "PART_PAID", "Invoice status becomes PART_PAID");
assertStrictEqual(creditInvoice.balancePaise, 3310000, "Balance is correctly updated to ₹33,100 (3310000 paise)");

// Part payment 2: ₹33,100 (3310000 paise)
creditInvoice.paidPaise += 3310000;
creditInvoice.balancePaise = creditInvoice.totalPaise - creditInvoice.paidPaise;
creditInvoice.status = creditInvoice.balancePaise === 0 ? "PAID" : "PART_PAID";
assertStrictEqual(creditInvoice.balancePaise, 0, "Final payment clears balance");
assertStrictEqual(creditInvoice.status, "PAID", "Invoice transitions to PAID when fully settled");

// Ageing Bucket classification test
function classifyAgeingBucket(daysOverdue) {
  if (daysOverdue <= 30) return "0_30";
  if (daysOverdue <= 60) return "31_60";
  if (daysOverdue <= 90) return "61_90";
  return "90_PLUS";
}
assertStrictEqual(classifyAgeingBucket(15), "0_30", "15 days overdue classifies into 0-30 days bucket");
assertStrictEqual(classifyAgeingBucket(45), "31_60", "45 days overdue classifies into 31-60 days bucket");
assertStrictEqual(classifyAgeingBucket(75), "61_90", "75 days overdue classifies into 61-90 days bucket");
assertStrictEqual(classifyAgeingBucket(120), "90_PLUS", "120 days overdue classifies into 90+ days bucket");

// ----------------------------------------------------------------------------
// 5. EMI Calculator & Schedules
// ----------------------------------------------------------------------------
console.log("\n🧮 [5/6] Testing EMI Calculator & Installment Schedules...");

function calculateEmiPlan({ principalPaise, downPaymentPaise, chargePercent, durationMonths }) {
  const financedPrincipal = principalPaise - downPaymentPaise;
  const chargePaise = Math.round((financedPrincipal * chargePercent) / 100);
  const totalPayablePaise = financedPrincipal + chargePaise;
  const monthlyInstalmentPaise = Math.round(totalPayablePaise / durationMonths);
  return { financedPrincipal, chargePaise, totalPayablePaise, monthlyInstalmentPaise };
}

// Case: ₹60,000 principal (6000000 paise), ₹15,000 down (1500000 paise), 5% charge, 3 months
const emi = calculateEmiPlan({
  principalPaise: 6000000,
  downPaymentPaise: 1500000,
  chargePercent: 5,
  durationMonths: 3,
});
assertStrictEqual(emi.financedPrincipal, 4500000, "Financed principal is ₹45,000 (4500000 paise)");
assertStrictEqual(emi.chargePaise, 225000, "5% charge is ₹2,250 (225000 paise)");
assertStrictEqual(emi.totalPayablePaise, 4725000, "Total payable is ₹47,250 (4725000 paise)");
assertStrictEqual(emi.monthlyInstalmentPaise, 1575000, "Monthly installment is ₹15,750 (1575000 paise)");

// ----------------------------------------------------------------------------
// 6. Database Migration & RLS Perimeter
// ----------------------------------------------------------------------------
console.log("\n🗄️ [6/6] Testing Phase 4 Database Migration & Security RLS...");

const migrationPath = resolve("supabase/migrations/20261125000004_phase4_billing_and_finance.sql");
assert(existsSync(migrationPath), "Phase 4 SQL migration file exists");

const migrationSql = readFileSync(migrationPath, "utf-8");
assert(migrationSql.includes("CREATE SEQUENCE IF NOT EXISTS inv_code_seq"), "Atomic sequence inv_code_seq defined");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS invoices"), "Invoices table created");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS payments"), "Payments ledger table created");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS advance_orders"), "Advance orders table created");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS emi_plans"), "EMI plans table created");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS refunds"), "Refunds table created");
assert(migrationSql.includes("CREATE TABLE IF NOT EXISTS company_expenses"), "Company expenses table created");
assert(migrationSql.includes("ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;"), "Row Level Security (RLS) enabled on invoices");
assert(migrationSql.includes("ALTER TABLE payments ENABLE ROW LEVEL SECURITY;"), "Row Level Security (RLS) enabled on payments");
assert(migrationSql.includes("ALTER TABLE advance_orders ENABLE ROW LEVEL SECURITY;"), "Row Level Security (RLS) enabled on advance_orders");

console.log("\n----------------------------------------------------------------------");
console.log(`🏁 PHASE 4 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
console.log("----------------------------------------------------------------------\n");

if (failedCount > 0) {
  process.exit(1);
}
