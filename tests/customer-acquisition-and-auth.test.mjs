import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
require.extensions[".ts"] = (mod, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  mod._compile(js, filename);
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request.startsWith("@/")) {
    return originalRequire.call(
      this,
      path.resolve("src", request.slice(2) + ".ts")
    );
  }
  return originalRequire.call(this, request);
};

const {
  buildMonthlyBuckets,
  computeAcquisitionSummary,
  computeCollectionRatePercent,
  formatCustomerCount,
  getAcquisitionChannelLabel,
} = require(path.resolve(
  "src/lib/admin-controls/customer-acquisition-helpers.ts"
));
const { normalizeAdminDateRange } = require(path.resolve(
  "src/lib/admin-controls/date-range.ts"
));
const { isAllowedAdminEmail, sanitizeAdminRedirect } = require(path.resolve(
  "src/lib/auth/constants.ts"
));

// 1. Zero customers
assert.deepEqual(computeAcquisitionSummary(0, []), {
  newCustomers: 0,
  attributedCustomers: 0,
  attributionCoveragePercent: 0,
  activeChannels: 0,
});
assert.deepEqual(buildMonthlyBuckets([]), []);

// 2. One customer (singular label)
assert.equal(formatCustomerCount(1), "1 customer");
assert.equal(formatCustomerCount(2), "2 customers");
assert.deepEqual(
  computeAcquisitionSummary(1, [
    {
      source: "DIRECT",
      customerCount: 1,
      invoiceValuePaise: 10000,
      collectionsPaise: 5000,
      outstandingPaise: 5000,
    },
  ]),
  {
    newCustomers: 1,
    attributedCustomers: 1,
    attributionCoveragePercent: 100,
    activeChannels: 1,
  }
);

// 3. Tied acquisition channels + unattributed + no "(legacy)" suffixes
assert.equal(getAcquisitionChannelLabel("DIRECT"), "Direct");
assert.equal(getAcquisitionChannelLabel("COLD_OUTREACH"), "Cold Outreach");
assert.deepEqual(
  computeAcquisitionSummary(4, [
    {
      source: "COLD_OUTREACH",
      customerCount: 1,
      invoiceValuePaise: 10000,
      collectionsPaise: 10000,
      outstandingPaise: 0,
    },
    {
      source: "DIRECT",
      customerCount: 1,
      invoiceValuePaise: 20000,
      collectionsPaise: 10000,
      outstandingPaise: 10000,
    },
    {
      source: "UNATTRIBUTED",
      customerCount: 2,
      invoiceValuePaise: 0,
      collectionsPaise: 0,
      outstandingPaise: 0,
    },
  ]),
  {
    newCustomers: 4,
    attributedCustomers: 2,
    attributionCoveragePercent: 50,
    activeChannels: 2,
  }
);

// 4. One month vs multiple months
const singleMonth = buildMonthlyBuckets([
  { month: "2026-12", source: "COLD_OUTREACH", customerCount: 1 },
  { month: "2026-12", source: "DIRECT", customerCount: 1 },
  { month: "2026-12", source: "UNATTRIBUTED", customerCount: 2 },
]);
assert.equal(singleMonth.length, 1);
assert.equal(singleMonth[0].label, "Dec 2026");
assert.equal(singleMonth[0].totalCustomers, 4);
assert.equal(singleMonth[0].attributionPercent, 50);

const multiMonth = buildMonthlyBuckets([
  { month: "2026-11", source: "GOOGLE", customerCount: 2 },
  { month: "2026-12", source: "INSTAGRAM", customerCount: 3 },
]);
assert.equal(multiMonth.length, 2);
assert.equal(multiMonth[0].label, "Nov 2026");
assert.equal(multiMonth[1].label, "Dec 2026");

// 5. Custom date range & collection rate
assert.deepEqual(
  normalizeAdminDateRange("CUSTOM", new Date("2026-12-30T00:00:00Z"), {
    from: "2026-10-01",
    to: "2026-12-30",
  }),
  { from: "2026-10-01", to: "2026-12-30" }
);
assert.equal(computeCollectionRatePercent(0, 0), null);
assert.equal(computeCollectionRatePercent(10000, 7500), 75);

// 6. Google Admin allowlist & redirect safety
assert.equal(isAllowedAdminEmail("cenexasystems@gmail.com"), true);
assert.equal(isAllowedAdminEmail("random.user@gmail.com"), false);
assert.equal(sanitizeAdminRedirect("/admin/finance/reports/acquisition"), "/admin/finance/reports/acquisition");
assert.equal(sanitizeAdminRedirect("https://evil.example"), "/admin");

console.log(
  "PASS: Customer Acquisition analytics, monthly buckets, collection rate, and admin auth allowlist tests passed."
);
