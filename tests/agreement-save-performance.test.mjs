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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  mod._compile(js, filename);
};

const calls = [];
const builder = {
  select(columns) { calls.push(["select", columns]); return this; },
  eq(column, value) { calls.push(["eq", column, value]); return this; },
  single() { calls.push(["single"]); return Promise.resolve({ data: { id: "11111111-1111-4111-8111-111111111111", agreement_code: "AGR-0001" }, error: null }); },
};
const supabase = {
  from(table) { calls.push(["from", table]); return builder; },
  async rpc(name) { calls.push(["rpc", name]); return { data: { agreement_id: "11111111-1111-4111-8111-111111111111", replayed: false }, error: null }; },
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === "@/lib/auth/require-admin") return { requireAdminSession: async () => ({ supabase, session: { profile: { id: "22222222-2222-4222-8222-222222222222" } } }) };
  if (request === "./audit") return { recordAudit: async () => undefined };
  return originalRequire.call(this, request);
};
const { createAgreement } = require(path.resolve("src/lib/data/agreements.ts"));
Module.prototype.require = originalRequire;

const result = await createAgreement({
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  customerId: "44444444-4444-4444-8444-444444444444",
  name: "Performance fixture",
  arrangementType: "ONE_TIME",
  businessDivision: "WEB_DEV",
  startDate: "2026-12-06",
  paymentTermsDays: 15,
  renewalType: "NONE",
  components: [{ description: "Website", amountPaise: 5000000, quantity: 1, frequency: "ONE_TIME", billingTrigger: "SCHEDULED", anchorDate: "2026-12-06", startDate: "2026-12-06", dueTermsDays: 15 }],
});

assert.deepEqual(result, { success: true, agreementId: "11111111-1111-4111-8111-111111111111", agreementCode: "AGR-0001" });
assert.equal(calls.filter(([kind]) => kind === "rpc").length, 1);
assert.equal(calls.filter(([kind]) => kind === "from").length, 1);
assert.equal(calls.some(([kind, table]) => kind === "from" && table === "customers"), false);
console.log("PASS: Agreement save confirms the persisted record without re-fetching agreement history and reference data in the server action.");
