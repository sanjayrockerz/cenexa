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
  if (request === '@/lib/whatsapp') return originalRequire.call(this, path.resolve('src/lib/whatsapp.ts'));
  if (request === '@/lib/utils/currency') return originalRequire.call(this, path.resolve('src/lib/utils/currency.ts'));
  return originalRequire.call(this, request);
};

const { buildWhatsAppUrl, invoiceWhatsAppMessage, paymentWhatsAppMessage, paymentReminderWhatsAppMessage } = require(path.resolve('src/lib/admin-controls/whatsapp.ts'));

assert.equal(buildWhatsAppUrl('+91 98765 43210', 'hello'), 'https://wa.me/919876543210?text=hello');
assert.equal(buildWhatsAppUrl('09876543210', 'hello'), 'https://wa.me/919876543210?text=hello');
assert.equal(buildWhatsAppUrl(undefined, 'hello'), null);

const shareUrl = 'https://cenexa-digital-studio.vercel.app/invoice/INV-2026-000001?token=opaque';
const newInvoice = invoiceWhatsAppMessage({ customerName: 'தமிழ் & Urban', invoiceNumber: 'INV-2026-000001', amountPaise: 5000000, subtotalPaise: 5000000, taxPaise: 0, amountReceivedPaise: 1250000, paymentMethod: 'Bank Transfer / UPI', balancePaise: 3750000, status: 'PART_PAID', issueDate: '14 Dec 2026', shareUrl });
assert.match(newInvoice, /தமிழ் & Urban/);
assert.match(newInvoice, /Invoice: INV-2026-000001/);
assert.match(newInvoice, /Grand total: ₹50,000\.00/);
assert.match(newInvoice, /Subtotal: ₹50,000\.00/);
assert.match(newInvoice, /Amount received: ₹12,500\.00/);
assert.match(newInvoice, /Payment method: Bank Transfer \/ UPI/);
assert.match(newInvoice, /Outstanding balance: ₹37,500\.00/);
assert.match(newInvoice, /Invoice date: 14 Dec 2026/);
assert.ok(newInvoice.includes(shareUrl));
const invoiceWhatsAppUrl = buildWhatsAppUrl('+91 98765 43210', newInvoice);
assert.ok(invoiceWhatsAppUrl);
assert.equal(new URL(invoiceWhatsAppUrl).searchParams.get('text'), newInvoice);
assert.ok(invoiceWhatsAppUrl.includes(encodeURIComponent('தமிழ் & Urban')));
assert.equal((invoiceWhatsAppUrl.match(/%25/g) || []).length, 0, 'message text is encoded exactly once');

const receipt = paymentWhatsAppMessage({ customerName: 'Urban', receiptNumber: 'PAY-000001', amountPaise: 123456, paymentMethod: 'Bank Transfer / UPI', paymentDate: '14 Dec 2026', linkedRecord: 'INV-2026-000001', balancePaise: 376544 });
assert.match(receipt, /Amount Received: ₹1,234\.56/);
assert.match(receipt, /Remaining Balance: ₹3,765\.44/);
const reminder = paymentReminderWhatsAppMessage({ customerName: 'Urban', invoiceNumber: 'INV-2026-000001', balancePaise: 1000000, dueDate: '14 Jan 2027' });
assert.match(reminder, /Due Date: 14 Jan 2027/);
console.log('PASS: WhatsApp invoice details, Unicode, rupees, special characters, secure links and one-pass URL encoding.');
