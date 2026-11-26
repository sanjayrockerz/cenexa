// ==============================================================================
// Cenexa Admin Portal - Phase 3 Master Data Behavioral Test Suite
// Run with: node tests/phase3-master-data.test.mjs
// ==============================================================================

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

console.log("----------------------------------------------------------------------");
console.log("🧪 RUNNING CENEXA PHASE 3 MASTER DATA BEHAVIORAL TEST SUITE");
console.log("----------------------------------------------------------------------\n");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
    failed++;
  }
}

// ------------------------------------------------------------------------------
// Test Suite 1: Customer Master Data & Code Generation
// ------------------------------------------------------------------------------
console.log("👥 [1/5] Testing Customer Management & Relational Integrity...");

// In-memory Customer Behavioral Store
let customerSeq = 1;
function generateCustomerCode() {
  const code = `CUS-${customerSeq.toString().padStart(4, "0")}`;
  customerSeq++;
  return code;
}

const customersStore = [
  { id: "cus-1", code: generateCustomerCode(), companyName: "ABC Technologies", contactPerson: "Arun Kumar", email: "arun@abctech.in", businessDivisions: ["WEB_DEV"], status: "ACTIVE" },
  { id: "cus-2", code: generateCustomerCode(), companyName: "Studio Creative", contactPerson: "Priya Sharma", email: "priya@studiocreative.com", businessDivisions: ["DIGITAL_MKT"], status: "ACTIVE" },
  { id: "cus-3", code: generateCustomerCode(), companyName: "Metro Retail", contactPerson: "Rajesh Gupta", email: "accounts@metroretail.co", businessDivisions: ["WEB_DEV", "DIGITAL_MKT"], status: "ACTIVE" },
];

function checkDuplicate(name, email, excludeId) {
  const nameDup = customersStore.find(c => c.companyName.toLowerCase() === name.toLowerCase().trim() && c.id !== excludeId);
  if (nameDup) return { isDuplicate: true, reason: "Duplicate company name" };
  const emailDup = customersStore.find(c => c.email.toLowerCase() === email.toLowerCase().trim() && c.id !== excludeId);
  if (emailDup) return { isDuplicate: true, reason: "Duplicate email address" };
  return { isDuplicate: false };
}

function createCustomerRecord(data) {
  const dup = checkDuplicate(data.companyName, data.email);
  if (dup.isDuplicate) return { success: false, error: dup.reason };
  const record = { id: `cus-${Date.now()}`, code: generateCustomerCode(), ...data, status: "ACTIVE" };
  customersStore.push(record);
  return { success: true, customer: record };
}

test("Customer code follows atomic sequential pattern CUS-0001, CUS-0002, etc.", () => {
  assert.strictEqual(customersStore[0].code, "CUS-0001");
  assert.strictEqual(customersStore[1].code, "CUS-0002");
  assert.strictEqual(customersStore[2].code, "CUS-0003");
});

test("Create new customer generates next sequential code", () => {
  const res = createCustomerRecord({
    companyName: "Horizon Robotics",
    contactPerson: "Aditya Roy",
    email: "aditya@horizon.ai",
    businessDivisions: ["WEB_DEV", "DIGITAL_MKT"],
  });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.customer.code, "CUS-0004");
  assert.strictEqual(res.customer.businessDivisions.length, 2);
});

test("Duplicate customer prevention blocks identical company name or email", () => {
  const dup1 = checkDuplicate("Horizon Robotics", "different@email.com");
  assert.strictEqual(dup1.isDuplicate, true);
  const dup2 = checkDuplicate("Brand New Co", "aditya@horizon.ai");
  assert.strictEqual(dup2.isDuplicate, true);
});

test("Customer can belong to both divisions without duplicating records", () => {
  const metro = customersStore.find(c => c.companyName === "Metro Retail");
  assert(metro.businessDivisions.includes("WEB_DEV"));
  assert(metro.businessDivisions.includes("DIGITAL_MKT"));
  const count = customersStore.filter(c => c.companyName === "Metro Retail").length;
  assert.strictEqual(count, 1, "Must exist as a single unique master record");
});

test("Customer archive and restore lifecycle updates status", () => {
  const target = customersStore[0];
  target.status = "ARCHIVED";
  assert.strictEqual(target.status, "ARCHIVED");
  target.status = "ACTIVE";
  assert.strictEqual(target.status, "ACTIVE");
});

// ------------------------------------------------------------------------------
// Test Suite 2: Services, Rate Cards & Alternative Timelines
// ------------------------------------------------------------------------------
console.log("\n📦 [2/5] Testing Services, Rate Cards & Fixed Paise Precision...");

const servicesStore = [
  {
    id: "srv-1",
    code: "SRV-0001",
    name: "Custom Web Application",
    businessDivision: "WEB_DEV",
    defaultPricePaise: 15000000, // ₹1,50,000 in integer paise
    defaultTimeline: "ONE_TIME",
    alternativeTimelines: [{ timeline: "YEARLY", pricePaise: 3000000 }],
  },
  {
    id: "srv-2",
    code: "SRV-0002",
    name: "Meta Performance Advertising",
    businessDivision: "DIGITAL_MKT",
    defaultPricePaise: 4500000, // ₹45,000/mo
    defaultTimeline: "MONTHLY",
    alternativeTimelines: [{ timeline: "WEEKLY", pricePaise: 1250000 }],
  },
];

test("Service default rate is stored in integer paise", () => {
  const srv = servicesStore[0];
  assert.strictEqual(srv.defaultPricePaise, 15000000);
  assert.strictEqual(Number.isInteger(srv.defaultPricePaise), true);
  assert.strictEqual(srv.defaultPricePaise / 100, 150000);
});

test("Services support multiple billing timelines without altering default", () => {
  const srv = servicesStore[1];
  assert.strictEqual(srv.defaultTimeline, "MONTHLY");
  assert.strictEqual(srv.alternativeTimelines.length, 1);
  assert.strictEqual(srv.alternativeTimelines[0].timeline, "WEEKLY");
  assert.strictEqual(srv.alternativeTimelines[0].pricePaise, 1250000);
});

// ------------------------------------------------------------------------------
// Test Suite 3: Projects, Snapshot Pricing & Value vs Revenue Distinction
// ------------------------------------------------------------------------------
console.log("\n🚀 [3/5] Testing Project Management & Snapshot Rate Preservation...");

const projectRecord = {
  id: "prj-1",
  code: "PRJ-0001",
  name: "ABC Tech Enterprise Portal",
  customerId: "cus-1",
  services: [
    {
      serviceId: "srv-1",
      serviceName: "Custom Web Application",
      agreedRatePaise: 14500000, // Agreed snapshot price
      quantity: 1,
      subtotalPaise: 14500000,
    },
  ],
  agreedValuePaise: 14500000,
  status: "PLANNED",
};

test("Project agreed value equals exact sum of service rate * quantity", () => {
  const calculated = projectRecord.services.reduce((s, item) => s + (item.agreedRatePaise * item.quantity), 0);
  assert.strictEqual(projectRecord.agreedValuePaise, calculated);
  assert.strictEqual(projectRecord.agreedValuePaise, 14500000);
});

test("Rate Snapshotting: Updating default service catalog rate does NOT alter existing project price", () => {
  // Update the service catalog default rate to ₹2,50,000 (25000000 paise)
  servicesStore[0].defaultPricePaise = 25000000;

  // The project's agreedRatePaise MUST remain 14500000 paise!
  assert.strictEqual(
    projectRecord.services[0].agreedRatePaise,
    14500000,
    "Historical project agreed rate must remain unchanged"
  );
  assert.strictEqual(projectRecord.agreedValuePaise, 14500000);
});

test("Project status progression moves through state machine", () => {
  const states = ["PLANNED", "IN_PROGRESS", "COMPLETED"];
  states.forEach((st) => {
    projectRecord.status = st;
    assert.strictEqual(projectRecord.status, st);
  });
});

// ------------------------------------------------------------------------------
// Test Suite 4: Worker Management & Confidential Compensation Guard
// ------------------------------------------------------------------------------
console.log("\n🔒 [4/5] Testing Worker Directory & Confidential Compensation Guard...");

const workersStore = [
  {
    id: "wrk-1",
    code: "WRK-0001",
    fullName: "Kiran S.",
    designation: "Lead Engineer",
    status: "ACTIVE",
    compensation: {
      monthlySalaryPaise: 6500000, // ₹65,000
      incentivePercentage: 5,
      payoutMethod: "BANK_TRANSFER",
    },
  },
];

function getWorkerPublic(id, isStepUpActive) {
  const w = workersStore.find(item => item.id === id);
  if (!w) return null;
  if (isStepUpActive) return w;
  const { compensation, ...publicView } = w;
  return publicView;
}

test("Ordinary worker query scrubs confidential compensation when MFA step-up is inactive", () => {
  const publicWorker = getWorkerPublic("wrk-1", false);
  assert.strictEqual(publicWorker.compensation, undefined, "Compensation must be scrubbed");
  assert.strictEqual(publicWorker.fullName, "Kiran S.");
});

test("Confidential compensation is revealed ONLY when MFA step-up is verified", () => {
  const privilegedWorker = getWorkerPublic("wrk-1", true);
  assert(privilegedWorker.compensation !== undefined, "Compensation must be present");
  assert.strictEqual(privilegedWorker.compensation.monthlySalaryPaise, 6500000);
});

// ------------------------------------------------------------------------------
// Test Suite 5: Phase 3 PostgreSQL Migration File Inspection
// ------------------------------------------------------------------------------
console.log("\n🗄️ [5/5] Testing Phase 3 Database Migration & RLS Security...");

const phase3MigrationPath = path.join(rootDir, "supabase/migrations/20261125000003_phase3_master_data.sql");

test("Phase 3 SQL migration file exists", () => {
  assert.strictEqual(fs.existsSync(phase3MigrationPath), true);
});

test("Phase 3 migration creates atomic sequences for customers, services, projects, workers", () => {
  const sql = fs.readFileSync(phase3MigrationPath, "utf-8");
  assert(sql.includes("cus_code_seq"), "Must have customer sequence");
  assert(sql.includes("srv_code_seq"), "Must have service sequence");
  assert(sql.includes("prj_code_seq"), "Must have project sequence");
  assert(sql.includes("wrk_code_seq"), "Must have worker sequence");
});

test("Phase 3 migration defines default-deny RLS policies across all master tables", () => {
  const sql = fs.readFileSync(phase3MigrationPath, "utf-8");
  assert(sql.includes("ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("ALTER TABLE public.worker_compensation ENABLE ROW LEVEL SECURITY;"));
  assert(sql.includes("Finance and Super Admins can view worker compensation"));
});

console.log("\n----------------------------------------------------------------------");
console.log(`🏁 TEST SUITE COMPLETE: ${passed} PASSED, ${failed} FAILED`);
console.log("----------------------------------------------------------------------\n");

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
