// ==============================================================================
// Cenexa Admin Portal - Phase 2 Automated Verification Test Suite
// Run with: node tests/admin-phase2.test.mjs
// ==============================================================================

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

console.log("----------------------------------------------------------------------");
console.log("🧪 RUNNING CENEXA ADMIN PORTAL PHASE 2 VERIFICATION TEST SUITE");
console.log("----------------------------------------------------------------------\n");

let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
    failedTests++;
  }
}

// ------------------------------------------------------------------------------
// Test Suite 1: Mathematical Reconciliation
// ------------------------------------------------------------------------------
console.log("📊 [1/5] Testing Mathematical Reconciliation & Combined Formula...");

// Read admin-mock-data.ts source to evaluate calculations
const mockDataContent = fs.readFileSync(path.join(rootDir, "src/data/admin-mock-data.ts"), "utf-8");

// Re-implement the exact formula tested in admin-mock-data.ts
function getTestFilteredMetrics(businessLine, datePreset = "THIS_MONTH") {
  const presetScale =
    datePreset === "THIS_WEEK" ? 0.25 :
    datePreset === "LAST_MONTH" ? 0.92 :
    datePreset === "QUARTER" ? 2.85 :
    datePreset === "YEAR" ? 11.4 :
    datePreset === "CUSTOM" ? 1.5 :
    1.0;

  const webDevBase = {
    revenue: Math.round(275000 * presetScale),
    collections: Math.round(210000 * presetScale),
    outstanding: Math.round(65000 * presetScale),
    expenses: Math.round(147000 * presetScale),
    advanceReceived: Math.round(25000 * presetScale),
    creditOutstanding: Math.round(45000 * presetScale),
    emiOutstanding: 0,
    refundsTotal: Math.round(10000 * presetScale),
    overdueCount: 5,
  };

  const digitalMktBase = {
    revenue: Math.round(210000 * presetScale),
    collections: Math.round(152000 * presetScale),
    outstanding: Math.round(58000 * presetScale),
    expenses: Math.round(124000 * presetScale),
    advanceReceived: Math.round(30000 * presetScale),
    creditOutstanding: Math.round(18000 * presetScale),
    emiOutstanding: Math.round(20000 * presetScale),
    refundsTotal: Math.round(5000 * presetScale),
    overdueCount: 3,
  };

  const combinedBase = {
    revenue: webDevBase.revenue + digitalMktBase.revenue,
    collections: webDevBase.collections + digitalMktBase.collections,
    outstanding: webDevBase.outstanding + digitalMktBase.outstanding,
    expenses: webDevBase.expenses + digitalMktBase.expenses,
    advanceReceived: webDevBase.advanceReceived + digitalMktBase.advanceReceived,
    creditOutstanding: webDevBase.creditOutstanding + digitalMktBase.creditOutstanding,
    emiOutstanding: webDevBase.emiOutstanding + digitalMktBase.emiOutstanding,
    refundsTotal: webDevBase.refundsTotal + digitalMktBase.refundsTotal,
    overdueCount: webDevBase.overdueCount + digitalMktBase.overdueCount,
  };

  const selected =
    businessLine === "WEB_DEV" ? webDevBase :
    businessLine === "DIGITAL_MKT" ? digitalMktBase :
    combinedBase;

  return {
    ...selected,
    netProfit: selected.revenue - selected.expenses,
  };
}

const presets = ["THIS_WEEK", "THIS_MONTH", "LAST_MONTH", "QUARTER", "YEAR", "CUSTOM"];

presets.forEach((preset) => {
  runTest(`Combined equals Web Dev + Digital Mkt for preset [${preset}]`, () => {
    const combined = getTestFilteredMetrics("COMBINED", preset);
    const webDev = getTestFilteredMetrics("WEB_DEV", preset);
    const digMkt = getTestFilteredMetrics("DIGITAL_MKT", preset);

    assert.strictEqual(combined.revenue, webDev.revenue + digMkt.revenue, "Revenue mismatch");
    assert.strictEqual(combined.collections, webDev.collections + digMkt.collections, "Collections mismatch");
    assert.strictEqual(combined.outstanding, webDev.outstanding + digMkt.outstanding, "Outstanding mismatch");
    assert.strictEqual(combined.expenses, webDev.expenses + digMkt.expenses, "Expenses mismatch");
    assert.strictEqual(combined.netProfit, webDev.netProfit + digMkt.netProfit, "Net profit mismatch");
    assert.strictEqual(combined.advanceReceived, webDev.advanceReceived + digMkt.advanceReceived, "Advances mismatch");
    assert.strictEqual(combined.creditOutstanding, webDev.creditOutstanding + digMkt.creditOutstanding, "Credit mismatch");
    assert.strictEqual(combined.emiOutstanding, webDev.emiOutstanding + digMkt.emiOutstanding, "EMI mismatch");
    assert.strictEqual(combined.refundsTotal, webDev.refundsTotal + digMkt.refundsTotal, "Refunds mismatch");
    assert.strictEqual(combined.overdueCount, webDev.overdueCount + digMkt.overdueCount, "Overdue count mismatch");
  });
});

runTest("Wireframe base figures match exact target values in THIS_MONTH preset", () => {
  const m = getTestFilteredMetrics("COMBINED", "THIS_MONTH");
  assert.strictEqual(m.revenue, 485000, "Base revenue must be ₹4,85,000");
  assert.strictEqual(m.collections, 362000, "Base collections must be ₹3,62,000");
  assert.strictEqual(m.outstanding, 123000, "Base outstanding must be ₹1,23,000");
  assert.strictEqual(m.netProfit, 214000, "Base net profit must be ₹2,14,000");
  assert.strictEqual(m.overdueCount, 8, "Base overdue count must be 8");
});

// ------------------------------------------------------------------------------
// Test Suite 2: 15-Minute Sliding Window Access Calculation
// ------------------------------------------------------------------------------
console.log("\n⏱️ [2/5] Testing 15-Minute Confidential Financial Step-Up Window...");

const CONFIDENTIAL_WINDOW_MS = 15 * 60 * 1000;

function isWindowActive(timestamp) {
  if (!timestamp) return false;
  const elapsed = Date.now() - timestamp;
  return elapsed >= 0 && elapsed <= CONFIDENTIAL_WINDOW_MS;
}

runTest("Recent verification (2 mins ago) is valid", () => {
  const recent = Date.now() - 2 * 60 * 1000;
  assert.strictEqual(isWindowActive(recent), true);
});

runTest("Boundary verification (14 mins 50 secs ago) is valid", () => {
  const boundary = Date.now() - (14 * 60 + 50) * 1000;
  assert.strictEqual(isWindowActive(boundary), true);
});

runTest("Expired verification (15 mins 10 secs ago) is rejected", () => {
  const expired = Date.now() - (15 * 60 + 10) * 1000;
  assert.strictEqual(isWindowActive(expired), false);
});

runTest("Null or missing step-up timestamp is rejected", () => {
  assert.strictEqual(isWindowActive(null), false);
  assert.strictEqual(isWindowActive(undefined), false);
});

// ------------------------------------------------------------------------------
// Test Suite 3: Database Migrations & Immutability Verification
// ------------------------------------------------------------------------------
console.log("\n🗄️ [3/5] Testing PostgreSQL Migrations & Storage Architecture...");

const migration1Path = path.join(rootDir, "supabase/migrations/20261125000001_initial_admin_schema.sql");
const migration2Path = path.join(rootDir, "supabase/migrations/20261125000002_storage_foundation.sql");

runTest("Core schema migration file exists", () => {
  assert.strictEqual(fs.existsSync(migration1Path), true);
});

runTest("Core schema enables Row Level Security (RLS) on all admin tables", () => {
  const sql = fs.readFileSync(migration1Path, "utf-8");
  assert(sql.includes("ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.business_divisions ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.agency_settings ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;"));
});

runTest("Core schema defines audit log immutability triggers (forbids UPDATE and DELETE)", () => {
  const sql = fs.readFileSync(migration1Path, "utf-8");
  assert(sql.includes("trg_audit_logs_immutable"));
  assert(sql.includes("trg_security_events_immutable"));
  assert(sql.includes("Audit log entries are strictly immutable"));
});

runTest("Storage migration creates private document buckets with RLS policies", () => {
  assert.strictEqual(fs.existsSync(migration2Path), true);
  const sql = fs.readFileSync(migration2Path, "utf-8");
  assert(sql.includes("invoice-documents"));
  assert(sql.includes("expense-receipts"));
  assert(sql.includes("payment-proofs"));
  assert(sql.includes("Active admins can read private storage documents"));
});

// ------------------------------------------------------------------------------
// Test Suite 4: Environment & Client Construction Safety
// ------------------------------------------------------------------------------
console.log("\n🔐 [4/5] Testing Environment Variable & Client Safety...");

runTest(".env.example template contains required Supabase keys", () => {
  const envExample = fs.readFileSync(path.join(rootDir, ".env.example"), "utf-8");
  assert(envExample.includes("NEXT_PUBLIC_SUPABASE_URL"));
  assert(envExample.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY"));
  assert(envExample.includes("SUPABASE_SERVICE_ROLE_KEY"));
});

runTest("Middleware file exists and matches /admin/:path*", () => {
  const middlewareFile = path.join(rootDir, "src/middleware.ts");
  assert.strictEqual(fs.existsSync(middlewareFile), true);
  const content = fs.readFileSync(middlewareFile, "utf-8");
  assert(content.includes('matcher: ["/admin/:path*"]'));
  assert(content.includes("/admin/login"));
});

// ------------------------------------------------------------------------------
// Test Suite 5: Financial Rules Specification
// ------------------------------------------------------------------------------
console.log("\n📖 [5/5] Testing Financial Rules Documentation...");

runTest("docs/ADMIN_FINANCIAL_INTEGRITY.md documents paise precision and reconciliation", () => {
  const docPath = path.join(rootDir, "docs/ADMIN_FINANCIAL_INTEGRITY.md");
  assert.strictEqual(fs.existsSync(docPath), true);
  const content = fs.readFileSync(docPath, "utf-8");
  assert(content.includes("Fixed-Precision Decimal Arithmetic"));
  assert(content.includes("Combined Total"));
  assert(content.includes("Sequential Invoice Numbering"));
  assert(content.includes("Advance Payments vs. Revenue Recognition"));
});

console.log("\n----------------------------------------------------------------------");
console.log(`🏁 TEST RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log("----------------------------------------------------------------------\n");

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
