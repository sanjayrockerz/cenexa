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
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === "@/lib/auth/require-admin") return { requireAdminSession: async () => ({ supabase: {} }) };
  if (request === "./audit") return { recordAudit: async () => undefined };
  return originalRequire.call(this, request);
};
const { selectNextUnpaidAdvanceInstalment } = require(path.resolve("src/lib/utils/advance-schedule.ts"));
Module.prototype.require = originalRequire;

const next = selectNextUnpaidAdvanceInstalment([
  { status: "PENDING", dueDate: "2026-12-21", amountPaise: 3000000 },
  { status: "PAID", dueDate: "2026-12-06", amountPaise: 2000000 },
  { status: "PENDING", dueDate: "2027-01-15", amountPaise: 500000 },
]);
assert.deepEqual(next, { status: "PENDING", dueDate: "2026-12-21", amountPaise: 3000000 });
assert.equal(selectNextUnpaidAdvanceInstalment([{ status: "PAID", dueDate: "2026-12-06" }]), undefined);
console.log("PASS: Advance dashboard selects the earliest unpaid instalment and exposes its actual scheduled amount.");
