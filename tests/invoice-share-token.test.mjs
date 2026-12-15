import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
require.extensions[".ts"] = (mod, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  mod._compile(js, filename);
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === "server-only") return {};
  if (request === "@/lib/env") return { env: { SUPABASE_SECRET_KEY: "isolated-test-secret", SUPABASE_SERVICE_ROLE_KEY: undefined } };
  return originalRequire.call(this, request);
};

const { createInvoiceShareToken, verifyInvoiceShareToken, createInvoiceShareUrl } = require(path.resolve("src/lib/security/invoice-share.ts"));
const token = createInvoiceShareToken("INV-2026-000001");
assert.match(token, /^[A-Za-z0-9_-]{43}$/);
assert.equal(verifyInvoiceShareToken("INV-2026-000001", token), true);
assert.equal(verifyInvoiceShareToken("INV-2026-000002", token), false);
assert.equal(verifyInvoiceShareToken("INV-2026-000001", `${token.slice(0, -1)}x`), false);
assert.equal(verifyInvoiceShareToken("INV-2026-000001", null), false);

const shareUrl = createInvoiceShareUrl("INV-2026-000001");
assert.match(shareUrl, /^http:\/\/localhost:3000\/invoice\/INV-2026-000001\?token=/);
console.log("PASS: invoice share links use stable, unguessable HMAC tokens scoped to one invoice number.");
