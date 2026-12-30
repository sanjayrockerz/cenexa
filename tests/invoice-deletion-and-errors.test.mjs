import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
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

const { formatInvoiceActionError } = require(path.resolve(
  "src/lib/admin-controls/invoice-action-errors.ts"
));

assert.equal(
  formatInvoiceActionError(new Error("Administrator access required")),
  "You do not have permission to perform this action."
);
assert.equal(
  formatInvoiceActionError(new Error("Invoice not found")),
  "This record is no longer available."
);
assert.equal(
  formatInvoiceActionError(new Error("Only unissued draft invoices can be deleted")),
  "Only unissued draft invoices can be deleted."
);
assert.equal(
  formatInvoiceActionError(
    new Error('update or delete on table "invoices" violates foreign key constraint "invoice_creation_requests_invoice_id_fkey"')
  ),
  "This invoice cannot be deleted because it has associated payments or linked financial records."
);
assert.equal(
  formatInvoiceActionError(new Error("A cancellation reason of at least 8 characters is required.")),
  "A cancellation reason of at least 8 characters is required."
);
assert.equal(
  formatInvoiceActionError(new Error("Unexpected internal pg error stack")),
  "Unable to complete the request. Please try again."
);

console.log("PASS: Invoice action error mapping covers permissions, missing records, drafts, FK restrictions, and fallback.");
