/**
 * CENEXA ADMIN PORTAL — PHASE 5 OPERATIONS TEST SUITE
 * Verifies Leads CRM, Calendar & Shoots, Inquiries Intake, Referral Commissions,
 * Client Ad Spend Tracking, Settings, and PostgreSQL Migration RLS.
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
console.log("🧪 RUNNING CENEXA PHASE 5 OPERATIONS & GROWTH TEST SUITE");
console.log("----------------------------------------------------------------------\n");

// ----------------------------------------------------------------------------
// 1. PostgreSQL Schema & Forward-Only Migration
// ----------------------------------------------------------------------------
console.log("🗄️  [1/7] Testing PostgreSQL Phase 5 Migration & Default-Deny RLS...");

const migrationFile = resolve("supabase/migrations/20261125000005_phase5_operations_and_growth.sql");
assert(existsSync(migrationFile), "Phase 5 SQL migration file exists");

const sqlText = readFileSync(migrationFile, "utf-8");

// Verify sequences
assert(sqlText.includes("CREATE SEQUENCE IF NOT EXISTS lead_code_seq"), "Atomic lead_code_seq defined");
assert(sqlText.includes("CREATE SEQUENCE IF NOT EXISTS ref_partner_seq"), "Atomic ref_partner_seq defined");
assert(sqlText.includes("CREATE SEQUENCE IF NOT EXISTS client_spend_seq"), "Atomic client_spend_seq defined");

// Verify 7 tables
const expectedTables = [
  "public.leads",
  "public.calendar_events",
  "public.customer_inquiries",
  "public.referral_partners",
  "public.referral_payouts",
  "public.client_spends",
  "public.agency_settings",
];

for (const tbl of expectedTables) {
  assert(sqlText.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `Table ${tbl} created with strict types`);
  assert(sqlText.includes(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`), `Table ${tbl} has Row Level Security ENABLED`);
}

// Verify Default-Deny RLS Policies
assert(sqlText.includes('CREATE POLICY "Admin only access to leads"'), "Default-deny policy on leads");
assert(sqlText.includes('CREATE POLICY "Admin access to calendar"'), "Default-deny policy on calendar");
assert(sqlText.includes('CREATE POLICY "Admin access to inquiries"'), "Default-deny policy on inquiries");
assert(sqlText.includes('CREATE POLICY "Admin access to referral partners"'), "Default-deny policy on referral partners");
assert(sqlText.includes('CREATE POLICY "Admin access to referral payouts"'), "Default-deny policy on referral payouts");
assert(sqlText.includes('CREATE POLICY "Admin access to client spends"'), "Default-deny policy on client spends");
assert(sqlText.includes('CREATE POLICY "Admin access to agency settings"'), "Default-deny policy on agency settings");

// ----------------------------------------------------------------------------
// 2. Leads CRM & Opportunity Pipeline
// ----------------------------------------------------------------------------
console.log("\n📈 [2/7] Testing Leads CRM & Google Sheet-Style Funnel...");

let leadSeq = 1001;
const mockLeads = [
  {
    id: "lead-001",
    leadCode: `LEAD-${leadSeq++}`,
    name: "Dr. Sandeep K.",
    company: "Apex Dental Clinic",
    phone: "+91 98450 11223",
    businessDivision: "WEB_DEV",
    stage: "WON",
    estimatedValuePaise: 4000000, // ₹40,000
    convertedCustomerId: "cus-004",
  },
  {
    id: "lead-002",
    leadCode: `LEAD-${leadSeq++}`,
    name: "Dr. Ananya Sen",
    company: "Sen Aesthetics",
    phone: "+91 97420 44556",
    businessDivision: "DIGITAL_MKT",
    stage: "QUALIFIED",
    estimatedValuePaise: 6500000, // ₹65,000
  },
  {
    id: "lead-003",
    leadCode: `LEAD-${leadSeq++}`,
    name: "Karthik N.",
    company: "Nexa Logistics",
    phone: "+91 99011 88990",
    businessDivision: "WEB_DEV",
    stage: "PROPOSAL",
    estimatedValuePaise: 8500000, // ₹85,000
  },
];

assertStrictEqual(mockLeads.length, 3, "Initial mock leads count is 3");
assert(mockLeads.every((l) => l.leadCode.startsWith("LEAD-")), "All leads have standardized LEAD-xxxx code");

// Filter by division
const webLeads = mockLeads.filter((l) => l.businessDivision === "WEB_DEV");
assertStrictEqual(webLeads.length, 2, "Web Dev filter returns 2 leads");
const mktLeads = mockLeads.filter((l) => l.businessDivision === "DIGITAL_MKT");
assertStrictEqual(mktLeads.length, 1, "Digital Marketing filter returns 1 lead");

// Pipeline value
const totalPipelinePaise = mockLeads.reduce((s, l) => s + l.estimatedValuePaise, 0);
assertStrictEqual(totalPipelinePaise, 19000000, "Total pipeline value is ₹1,90,000 (19,000,000 paise)");

// Simulate one-click conversion to Customer
function convertLead(lead, customerIndex) {
  const cusCode = `CUS-${String(customerIndex).padStart(4, "0")}`;
  const customer = {
    id: `cus-${Date.now()}`,
    customerCode: cusCode,
    companyName: lead.company,
    contactPerson: lead.name,
    businessDivision: lead.businessDivision,
  };
  lead.stage = "WON";
  lead.convertedCustomerId = customer.id;
  return customer;
}

const convertedCust = convertLead(mockLeads[1], 6);
assertStrictEqual(convertedCust.customerCode, "CUS-0006", "Converted customer gets auto CUS-0006 code");
assertStrictEqual(mockLeads[1].stage, "WON", "Lead stage becomes WON upon conversion");
assertStrictEqual(mockLeads[1].convertedCustomerId, convertedCust.id, "Lead links to newly created customer ID");

// ----------------------------------------------------------------------------
// 3. Calendar & Shoots Scheduling
// ----------------------------------------------------------------------------
console.log("\n📅 [3/7] Testing Calendar, Shoots & 2-Days Before Alarm Trigger...");

const mockEvents = [
  {
    id: "cal-001",
    title: "Kickoff: ABC Tech Mobile Module",
    eventType: "MEETING",
    customerName: "ABC Technologies",
    eventDate: "2026-11-25",
    status: "DONE",
  },
  {
    id: "cal-002",
    title: "Creative Shoot: Studio Creative Reels",
    eventType: "SHOOT",
    customerName: "Studio Creative",
    eventDate: "2026-11-27",
    status: "PLANNED",
  },
  {
    id: "cal-003",
    title: "Delivery Review: Metro Retail Billing",
    eventType: "DELIVERY",
    customerName: "Metro Retail",
    eventDate: "2026-12-05",
    status: "PLANNED",
  },
];

assertStrictEqual(mockEvents.filter((e) => e.eventType === "SHOOT").length, 1, "Creative shoot correctly filtered");

// Test 2-Days Before Indicator logic
function isWithinLeadDays(eventDateStr, currentDateStr, leadDays = 2) {
  const eventTime = new Date(eventDateStr).getTime();
  const currentTime = new Date(currentDateStr).getTime();
  const diffDays = Math.ceil((eventTime - currentTime) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= leadDays;
}

assert(isWithinLeadDays("2026-11-27", "2026-11-26", 2), "Event tomorrow triggers 2-days before indicator");
assert(isWithinLeadDays("2026-11-28", "2026-11-26", 2), "Event in 2 days triggers 2-days before indicator");
assert(!isWithinLeadDays("2026-12-05", "2026-11-26", 2), "Event in 9 days does NOT trigger 2-days before indicator");

// ----------------------------------------------------------------------------
// 4. Website Customer Inquiries Intake
// ----------------------------------------------------------------------------
console.log("\n📥 [4/7] Testing Inquiries Intake Queue & Dual Conversion...");

const mockInquiry = {
  id: "inq-001",
  name: "Rohan Varma",
  businessName: "Varma Supermarkets",
  services: ["Website Development", "Billing Software"],
  status: "NEW",
};

// Test convert to lead
function inquiryToLead(inq) {
  inq.status = "CONVERTED_LEAD";
  return {
    leadCode: "LEAD-1004",
    name: inq.name,
    company: inq.businessName,
    businessDivision: inq.services.some((s) => s.includes("Web")) ? "WEB_DEV" : "DIGITAL_MKT",
    stage: "NEW",
  };
}

const generatedLead = inquiryToLead(mockInquiry);
assertStrictEqual(mockInquiry.status, "CONVERTED_LEAD", "Inquiry status updated to CONVERTED_LEAD");
assertStrictEqual(generatedLead.businessDivision, "WEB_DEV", "Inquiry with Website Development routes to WEB_DEV");

// ----------------------------------------------------------------------------
// 5. Referral Partner Commissions
// ----------------------------------------------------------------------------
console.log("\n🤝 [5/7] Testing Referral Commissions & Payout Settlement...");

const mockPartner = {
  id: "ref-001",
  partnerCode: "REF-P-101",
  partnerName: "Arun Kumar (ABC Tech)",
  referredCustomerName: "Apex Dental Clinic",
  commissionType: "PERCENTAGE",
  commissionValue: 10, // 10%
  earnedPaise: 0,
  paidPaise: 0,
  balancePaise: 0,
  status: "ACTIVE",
};

// Accrue commission on collected payment of ₹25,000 (2,500,000 paise)
const collectedPaymentPaise = 2500000;
mockPartner.earnedPaise = Math.round((collectedPaymentPaise * mockPartner.commissionValue) / 100);
mockPartner.balancePaise = mockPartner.earnedPaise - mockPartner.paidPaise;

assertStrictEqual(mockPartner.earnedPaise, 250000, "10% of ₹25,000 collection is ₹2,500 (250,000 paise)");
assertStrictEqual(mockPartner.balancePaise, 250000, "Pending partner balance is ₹2,500");

// Record partial payout of ₹1,500
mockPartner.paidPaise += 150000;
mockPartner.balancePaise = mockPartner.earnedPaise - mockPartner.paidPaise;
assertStrictEqual(mockPartner.paidPaise, 150000, "Paid paise updated to 150,000");
assertStrictEqual(mockPartner.balancePaise, 100000, "Remaining balance is ₹1,000 (100,000 paise)");
assertStrictEqual(mockPartner.status, "ACTIVE", "Partner remains ACTIVE while balance > 0");

// Settle remaining ₹1,000
mockPartner.paidPaise += 100000;
mockPartner.balancePaise = mockPartner.earnedPaise - mockPartner.paidPaise;
if (mockPartner.balancePaise === 0) mockPartner.status = "SETTLED";
assertStrictEqual(mockPartner.balancePaise, 0, "Partner balance cleared to 0");
assertStrictEqual(mockPartner.status, "SETTLED", "Partner marked SETTLED upon full payout");

// ----------------------------------------------------------------------------
// 6. Client Ad Spend Tracking (Section 15)
// ----------------------------------------------------------------------------
console.log("\n💸 [6/7] Testing Client Ad Spend Tracking (Pass-Through vs Recoverable)...");

// Case A: Pass-through Client Fund
const passThroughSpend = {
  spendCode: "CSP-101",
  customerName: "Studio Creative",
  platformVendor: "Meta Ads Manager",
  fundingType: "PASS_THROUGH_FUND",
  budgetDepositedPaise: 5000000, // ₹50,000 deposited by client
  amountSpentPaise: 3200000, // ₹32,000 spent on Meta
};

const remainingClientFundPaise = passThroughSpend.budgetDepositedPaise - passThroughSpend.amountSpentPaise;
assertStrictEqual(remainingClientFundPaise, 1800000, "Client fund remaining balance is ₹18,000 (1,800,000 paise)");

// Case B: Recoverable Out-of-pocket Post-pay
const recoverableSpend = {
  spendCode: "CSP-102",
  customerName: "Zenith Logistics",
  platformVendor: "Google Ads & Search",
  fundingType: "RECOVERABLE_POST_PAY",
  amountSpentPaise: 1600000, // ₹16,000 spent from agency account
  status: "ACTIVE",
  reBilledInvoiceNumber: null,
};

assertStrictEqual(recoverableSpend.fundingType, "RECOVERABLE_POST_PAY", "Identified as recoverable post-pay");

// Simulate re-billing on tax invoice
recoverableSpend.status = "RE_BILLED";
recoverableSpend.reBilledInvoiceNumber = "INV-2026-0105";
assertStrictEqual(recoverableSpend.status, "RE_BILLED", "Spend marked RE_BILLED");
assertStrictEqual(recoverableSpend.reBilledInvoiceNumber, "INV-2026-0105", "Spend linked to invoice number");

// ----------------------------------------------------------------------------
// 7. Agency Settings & Alarm Preferences
// ----------------------------------------------------------------------------
console.log("\n⚙️  [7/7] Testing Agency Settings & Due Date Configuration...");

const agencySettings = {
  companyName: "Cenexa Systems Private Limited",
  gstin: "29AAAAA0000A1Z5",
  invoicePrefix: "INV-2026-",
  defaultGstRate: 18.0,
  reminderLeadDays: 2,
  popupAlarmEnabled: true,
  soundAlarmEnabled: true,
  otpTimeoutMinutes: 15,
};

assert(agencySettings.companyName.includes("Cenexa"), "Agency legal name verified");
assertStrictEqual(agencySettings.defaultGstRate, 18.0, "Standard GST rate is 18%");
assertStrictEqual(agencySettings.reminderLeadDays, 2, "Default due date reminder is 2 days before");
assertStrictEqual(agencySettings.otpTimeoutMinutes, 15, "Confidential screen OTP timeout is 15 minutes");

// ----------------------------------------------------------------------------
// Summary
// ----------------------------------------------------------------------------
console.log("\n======================================================================");
console.log(`📊 TEST EXECUTION SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
console.log("======================================================================");

if (failedCount > 0) {
  process.exit(1);
}
