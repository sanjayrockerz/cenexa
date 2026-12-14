import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  mod._compile(js, filename);
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === '@/lib/utils/currency') return originalRequire.call(this, path.resolve('src/lib/utils/currency.ts'));
  return originalRequire.call(this, request);
};

const { buildWhatsAppUrl, invoiceWhatsAppMessage, paymentWhatsAppMessage, paymentReminderWhatsAppMessage } = require(path.resolve('src/lib/admin-controls/whatsapp.ts'));

assert.equal(buildWhatsAppUrl('+91 98765 43210', 'hello'), 'https://wa.me/919876543210?text=hello');
assert.equal(buildWhatsAppUrl('09876543210', 'hello'), 'https://wa.me/919876543210?text=hello');
assert.equal(buildWhatsAppUrl(undefined, 'hello'), null);

const newInvoice = invoiceWhatsAppMessage({ customerName: 'Urban', invoiceNumber: 'INV-2026-000001', amountPaise: 5000000, balancePaise: 5000000, status: 'PENDING', issueDate: '14 Dec 2026' });
assert.match(newInvoice, /Invoice No: INV-2026-000001/);
assert.match(newInvoice, /Total Amount: ₹50,000\.00/);
assert.match(newInvoice, /Invoice Date: 14 Dec 2026/);

const fullyPaid = invoiceWhatsAppMessage({ customerName: 'Urban', invoiceNumber: 'INV-2026-000001', amountPaise: 5000000, balancePaise: 0, status: 'PAID' });
assert.match(fullyPaid, /Payment Status: Fully Paid/);
assert.doesNotMatch(fullyPaid, /Amount Received:/);

const partiallyPaid = invoiceWhatsAppMessage({ customerName: 'Urban', invoiceNumber: 'INV-2026-000001', amountPaise: 5000000, balancePaise: 3000000, status: 'PARTIALLY PAID' });
assert.match(partiallyPaid, /Payment Update/);
assert.match(partiallyPaid, /Amount Received: ₹20,000\.00/);
assert.match(partiallyPaid, /Remaining Balance: ₹30,000\.00/);

const receipt = paymentWhatsAppMessage({ customerName: 'Urban', receiptNumber: 'PAY-000001', amountPaise: 123456, paymentMethod: 'Bank Transfer / UPI', paymentDate: '14 Dec 2026', linkedRecord: 'INV-2026-000001', balancePaise: 376544 });
assert.match(receipt, /Amount Received: ₹1,234\.56/);
assert.match(receipt, /Remaining Balance: ₹3,765\.44/);

const reminder = paymentReminderWhatsAppMessage({ customerName: 'Urban', invoiceNumber: 'INV-2026-000001', balancePaise: 1000000, dueDate: '14 Jan 2027', instalmentNumber: 2 });
assert.match(reminder, /Instalment: 2/);
assert.match(reminder, /Instalment Amount: ₹10,000\.00/);
assert.match(reminder, /Due Date: 14 Jan 2027/);

const emiReminder = paymentReminderWhatsAppMessage({ customerName: 'Urban', obligationReference: 'EMI-000123', referenceLabel: 'EMI Plan', balancePaise: 1000000, dueDate: '14 Jan 2027', instalmentNumber: 2 });
assert.match(emiReminder, /EMI Plan: EMI-000123/);
assert.match(emiReminder, /Instalment Amount: ₹10,000\.00/);

const advanceReminder = paymentReminderWhatsAppMessage({ customerName: 'Urban', obligationReference: 'ADV-000123', referenceLabel: 'Advance', balancePaise: 500000, dueDate: '14 Jan 2027', instalmentNumber: 1 });
assert.match(advanceReminder, /Advance: ADV-000123/);
assert.match(advanceReminder, /Instalment Amount: ₹5,000\.00/);

console.log('PASS: WhatsApp routing, invoice states, paise precision, receipts, invoice reminders, and EMI/advance instalment reminders.');
