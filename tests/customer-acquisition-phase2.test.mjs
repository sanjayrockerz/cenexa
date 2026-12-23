import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeAdminDateRange } from "../src/lib/admin-controls/date-range.ts";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("customer attribution offers seven channels and preserves legacy records", () => {
  const customers = source("../src/app/admin/customers/page.tsx");
  const migration = source("../supabase/migrations/20261223120000_customer_acquisition_sources.sql");
  const values = [...customers.matchAll(/\["([A-Z_]+)", "(?:Meta Ads|Instagram|Google|Referral|Facebook|Website|Other)"\]/g)].map((match) => match[1]);
  assert.deepEqual(values, ["META_ADS", "INSTAGRAM", "GOOGLE", "REFERRAL", "FACEBOOK", "WEBSITE", "OTHER"]);
  assert.match(migration, /'DIRECT', 'COLD_OUTREACH'/);
  assert.match(customers, /acquisitionSource: sourceFilter/);
  assert.match(customers, /"Acquisition Source"/);
});

test("Referral attribution does not create a partner during customer onboarding", () => {
  const customers = source("../src/app/admin/customers/page.tsx");
  const actions = source("../src/lib/data/customers.ts");
  const referrals = source("../src/lib/data/referrals.ts");
  assert.doesNotMatch(customers, /createReferralPartner|Commission Policy|Referred By/);
  assert.match(actions, /acquisitionSource: parsed\.data\.acquisitionSource/);
  assert.match(referrals, /New referral arrangements are retired/);
});

test("retired customer detail tabs stay out of navigation and their data requests", () => {
  const detail = source("../src/app/admin/customers/[id]/page.tsx");
  assert.doesNotMatch(detail, /Service Terms History|Meetings \(|Activity \(/);
  assert.match(detail, /Advances & EMI/);
  assert.match(detail, /Payment Breakdown/);
});

test("acquisition period helper returns inclusive calendar ranges", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  assert.deepEqual(normalizeAdminDateRange("LAST_MONTH", now), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(normalizeAdminDateRange("LAST_3_MONTHS", now), { from: "2026-10-01", to: "2026-12-23" });
  assert.deepEqual(normalizeAdminDateRange("LAST_6_MONTHS", now), { from: "2026-07-01", to: "2026-12-23" });
});

test("acquisition analytics is aggregated server-side and admin-gated", () => {
  const migration = source("../supabase/migrations/20261223121000_customer_acquisition_analytics.sql");
  const reader = source("../src/lib/data/customer-acquisition.ts");
  assert.match(reader, /requireAdminRpcSession/);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /public\.is_active_admin\(\)/);
  assert.match(migration, /count\(distinct co\.id\)/i);
  assert.match(migration, /'UNATTRIBUTED'/);
  assert.match(reader, /rpcSupabase\.rpc\("get_customer_acquisition_analytics"/);
});

test("existing referral balances remain readable and payable while new arrangements close", () => {
  const migration = source("../supabase/migrations/20261223121500_retire_new_referral_arrangements.sql");
  const rpcMigration = source("../supabase/migrations/20261223122000_retire_referral_onboarding_rpc.sql");
  const page = source("../src/app/admin/management/referrals/page.tsx");
  assert.match(migration, /for select to authenticated/i);
  assert.match(migration, /for update to authenticated/i);
  assert.match(rpcMigration, /create_customer_with_referral_atomic/);
  assert.match(rpcMigration, /from public, anon, authenticated/);
  assert.match(page, /Settle Legacy Balance/);
  assert.doesNotMatch(page, /Add Referral Partner|Register First Partner/);
});
