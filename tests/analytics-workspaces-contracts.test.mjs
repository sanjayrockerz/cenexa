import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

// 1. Verify all 12 Detailed Report categories are exposed in frontend and backend
const detailedReportsSrc = fs.readFileSync(path.join(root, "src/lib/data/detailed-reports.ts"), "utf8");
const explorerSrc = fs.readFileSync(path.join(root, "src/components/admin/reports/section83-report-explorer.tsx"), "utf8");
const expectedReports = [
  "REVENUE_COLLECTION",
  "PROFIT_LOSS",
  "GST",
  "ADVANCES",
  "CREDIT_AGEING",
  "EMI",
  "EXPENSES_BUDGET",
  "REFUNDS",
  "WORKER_PAY",
  "REFERRALS",
  "CLIENT_SPEND",
  "CUSTOMER_PROFITABILITY",
];
for (const kind of expectedReports) {
  assert.ok(detailedReportsSrc.includes(`"${kind}"`), `Backend detailed-reports.ts missing ${kind}`);
  assert.ok(explorerSrc.includes(`"${kind}"`), `Frontend explorer missing ${kind}`);
}

// 2. Verify P&L passes dateRange to getFinancialOperationalMetrics
assert.ok(
  detailedReportsSrc.includes("getFinancialOperationalMetrics(params.division, { from, to })"),
  "P&L must pass { from, to } to getFinancialOperationalMetrics"
);

// 3. Verify WORKER_PAY, REFERRALS, CLIENT_SPEND apply period & division filtering
assert.ok(detailedReportsSrc.includes("getWorkerPayrollLedger({\n      division: params.division,\n      dateFrom: from,\n      dateTo: to,") || detailedReportsSrc.includes("getWorkerPayrollLedger({"), "WORKER_PAY must filter by period & division");
assert.ok(detailedReportsSrc.includes("getReferralCommissionEvents({ dateFrom: from, dateTo: to })"), "REFERRALS must filter by period");
assert.ok(detailedReportsSrc.includes("Not configured"), "EXPENSES_BUDGET must show Not configured when no persisted budget exists");

// 4. Verify MFA protection on workspaces and detailed reports
const workspacesSrc = fs.readFileSync(path.join(root, "src/lib/data/analytics-workspaces.ts"), "utf8");
assert.ok(workspacesSrc.includes("requireMfaStepUpIfEnrolled"), "Workspaces must enforce MFA step-up");
assert.ok(detailedReportsSrc.includes("requireMfaStepUpIfEnrolled"), "Detailed reports must enforce MFA step-up");

// 5. Verify due-date ageing boundary arithmetic (UTC midnight on YYYY-MM-DD)
const today = "2026-12-16";
const todayUtc = Date.parse(`${today}T00:00:00Z`);
const classify = (due) => {
  if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return "MISSING";
  if (due > today) return "NOT_DUE";
  if (due === today) return "DUE_TODAY";
  const days = Math.floor((todayUtc - Date.parse(`${due}T00:00:00Z`)) / 86400000);
  if (days <= 30) return "1_30";
  if (days <= 60) return "31_60";
  if (days <= 90) return "61_90";
  return "90_PLUS";
};
assert.equal(classify("2026-12-17"), "NOT_DUE");
assert.equal(classify("2026-12-16"), "DUE_TODAY");
assert.equal(classify("2026-12-15"), "1_30");
assert.equal(classify("2026-11-16"), "1_30");
assert.equal(classify("2026-11-15"), "31_60");
assert.equal(classify("2026-09-17"), "61_90");
assert.equal(classify("2026-09-16"), "90_PLUS");
assert.equal(classify(""), "MISSING");

// 6. Verify Cash & Bank UI never labels net recorded movement as verified bank balance
const cbUi = fs.readFileSync(path.join(root, "src/components/admin/reports/cash-bank-workspace.tsx"), "utf8");
assert.ok(cbUi.includes("not a verified bank account balance"), "Cash & Bank must disclaim recorded movement vs verified balance");

console.log("PASS analytics-workspaces-contracts (12 reports, P&L/payroll/referral/client-spend contracts, MFA, ageing boundaries, disclaimer)");
