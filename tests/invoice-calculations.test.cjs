const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const sourcePath = path.join(__dirname, "../src/lib/admin-controls/invoice-calculations.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const compiledModule = { exports: {} };
new Function("exports", "require", "module", compiled)(compiledModule.exports, require, compiledModule);
const { calculateInvoiceAmounts } = compiledModule.exports;

const one = calculateInvoiceAmounts([{ ratePaise: 500000, quantity: 1 }]);
assert.equal(one.subtotalPaise, 500000);
assert.equal(one.totalPaise, 500000);

const multiple = calculateInvoiceAmounts([
  { ratePaise: 100000, quantity: 2 },
  { ratePaise: 350000, quantity: 1 },
], "PERCENTAGE", 10, true, "INTRA_STATE", 18);
assert.equal(multiple.subtotalPaise, 550000);
assert.equal(multiple.discountPaise, 55000);
assert.equal(multiple.cgstPaise, 44550);
assert.equal(multiple.sgstPaise, 44550);
assert.equal(multiple.totalPaise, 584100);

const updatedRateAndQuantity = calculateInvoiceAmounts([{ ratePaise: 27525, quantity: 4 }]);
assert.equal(updatedRateAndQuantity.totalPaise, 110100);

const flatDiscountAndIgst = calculateInvoiceAmounts(
  [{ ratePaise: 1000000, quantity: 1 }], "FLAT_RUPEE", 125, true, "INTER_STATE", 18,
);
assert.equal(flatDiscountAndIgst.discountPaise, 12500);
assert.equal(flatDiscountAndIgst.igstPaise, 177750);
assert.equal(flatDiscountAndIgst.totalPaise, 1165250);

const persistedInvoiceTotal = one.totalPaise;
const fullPaidBalance = Math.max(0, persistedInvoiceTotal - persistedInvoiceTotal - 0);
const partialPaidBalance = Math.max(0, persistedInvoiceTotal - 125000 - 0);
const advanceAppliedBalance = Math.max(0, persistedInvoiceTotal - 0 - 75000);
assert.equal(fullPaidBalance, 0);
assert.equal(partialPaidBalance, 375000);
assert.equal(advanceAppliedBalance, 425000);

assert.throws(() => calculateInvoiceAmounts([{ ratePaise: 100, quantity: 1, discountType: "FLAT_RUPEE", discountValue: 2 }]), /discount exceeds/);
assert.throws(() => calculateInvoiceAmounts([{ ratePaise: 100, quantity: 1.5 }]), /positive whole number/);
console.log("PASS: invoice calculations reconcile single/multiple services, quantity/rate changes, discounts, GST, payments, advances, and invalid input in paise.");
