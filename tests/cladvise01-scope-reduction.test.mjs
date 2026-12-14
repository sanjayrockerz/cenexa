import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const read = async (path) => readFile(new URL(path, import.meta.url), "utf8");
const [sidebar, invoiceForm, customer360, projectDetail, occurrenceLoader, alerts, reports, legacyHistory, receiptRoute] = await Promise.all([
  read("../src/components/admin/admin-sidebar.tsx"),
  read("../src/app/admin/finance/invoices/new/page.tsx"),
  read("../src/app/admin/customers/[id]/page.tsx"),
  read("../src/app/admin/projects/[id]/page.tsx"),
  read("../src/lib/data/billing-occurrences.ts"),
  read("../src/lib/data/alerts.ts"),
  read("../src/components/admin/reports/section83-report-explorer.tsx"),
  read("../src/lib/data/client-spend.ts"),
  read("../src/app/api/admin/client-spend/receipt/route.ts"),
]);

assert.doesNotMatch(sidebar, /\/admin\/commercial\/agreements|\/admin\/management\/client-spend/,
  "discontinued standalone modules must not remain in navigation");
await assert.rejects(access(new URL("../src/app/admin/commercial/agreements/page.tsx", import.meta.url)),
  "agreement management route must be absent");
await assert.rejects(access(new URL("../src/app/admin/management/client-spend/page.tsx", import.meta.url)),
  "client spend management route must be absent");

assert.doesNotMatch(invoiceForm, /getAgreements|CommercialAgreementEntity|selectedAgreementId/,
  "ordinary invoice creation must not require or load agreement management records");
assert.match(invoiceForm, /getEligibleBillingOccurrences/,
  "existing scheduled recurring and milestone charges must remain invoiceable");
assert.match(invoiceForm, /occurrenceId: occ\.id/,
  "scheduled charge invoicing must retain the occurrence linkage");
assert.match(customer360, /Historical service terms and billing schedules/,
  "saved service terms remain available as a historical read-only record");
assert.match(customer360, /\/api\/admin\/agreements\/\$\{ag\.id\}\/pdf/,
  "historical service documents remain retrievable");
assert.doesNotMatch(customer360, /Create Agreement|Record Client Funds|Record Client Expenditure/,
  "customer workspace must not expose discontinued creation controls");
assert.match(projectDetail, /Create invoice for this project/,
  "project workspace must provide direct invoice creation");
assert.match(invoiceForm, /initialProjectId = searchParams\.get\("projectId"\)/,
  "direct project invoice links must preselect the project in billing");
assert.match(occurrenceLoader, /eq\("state", "ELIGIBLE"\)/,
  "only eligible scheduled charges may be imported into an invoice");
assert.doesNotMatch(alerts, /Low Ad Fund|\/admin\/management\/client-spend|\/admin\/commercial\/agreements/,
  "alerts must not point into removed management routes");
assert.doesNotMatch(reports, /Client Funds Reconciliation|Client AD Spend/,
  "the discontinued client funds feature must not remain in the active report catalogue");
assert.match(legacyHistory, /export async function getClientSpends/,
  "historical client fund records remain readable");
assert.doesNotMatch(legacyHistory, /export async function (recordClientSpend|markSpendReBilled|recordRecoverableReimbursement)/,
  "discontinued client fund mutations must no longer be exposed as server actions");
assert.match(receiptRoute, /export async function GET/,
  "private historical client receipts remain retrievable");
assert.doesNotMatch(receiptRoute, /export async function POST/,
  "new client-fund receipt uploads must be disabled");

console.log("PASS: Standalone management routes removed; scheduled billing, direct invoicing, and historical records remain accessible without new Client Spend writes.");
