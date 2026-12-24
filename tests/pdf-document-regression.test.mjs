import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import ts from 'typescript';
import { PDFDocument } from 'pdf-lib';

require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  mod._compile(js, filename);
};
const originalRequire = Module.prototype.require;
Module.prototype.require = function (request) {
  if (request === '@/lib/utils/currency') return originalRequire.call(this, path.resolve('src/lib/utils/currency.ts'));
  return originalRequire.call(this, request);
};

const { generateInvoicePdf } = require(path.resolve('src/lib/pdf/invoice-pdf.ts'));
const { sanitizePdfValue } = require(path.resolve('src/lib/pdf/text.ts'));
const symbol = new Uint8Array(fs.readFileSync(path.resolve('public/images/cenexa-symbol.png')));
const company = {
  companyName: 'CENEXA SYSTEMS SAMPLE', legalName: 'CENEXA SYSTEMS SAMPLE',
  address: 'Sample registered address, Tamil Nadu, India', phone: '+91 90000 00000',
  email: 'billing@example.invalid', gstin: '33AAAAA0000A1Z5',
};
const customer = { companyName: 'Sample Customer', code: 'SAMPLE-CUS-0001', billingAddress: 'Sample billing address, Tamil Nadu', phone: '+91 91111 11111', email: 'customer@example.invalid', gstin: '33BBBBB0000B1Z5' };
const item = (id, description, ratePaise, quantity = 1) => ({ id, invoiceId: id, description, ratePaise, quantity, billingTimeline: 'ONE_TIME', amountPaise: ratePaise * quantity });
const makeInvoice = (overrides = {}) => ({
  id: 'sample-invoice', invoiceNumber: 'CEN/INV/SAMPLE/0001', customerId: 'sample-customer', customerName: customer.companyName,
  businessDivision: 'WEB_DEV', invoiceType: 'TAX_INVOICE', status: 'PENDING', subtotalPaise: 34500, discountPaise: 0,
  gstEnabled: false, gstType: 'INTRA_STATE', gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalTaxPaise: 0, totalPaise: 34500,
  paidPaise: 0, balancePaise: 34500, advanceAppliedPaise: 0, issueDate: '2026-12-24', dueDate: '2027-01-23',
  companySnapshot: { ...company, documentFormatVersion: 'CENEXA_A4_RECTANGULAR_V1' }, customerSnapshot: customer,
  items: [item('sample-item-1', 'Website Development', 34500)], createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z',
  ...overrides,
});

assert.equal(sanitizePdfValue('Cenexa Systems – Sample'), 'Cenexa Systems - Sample');
assert.equal(sanitizePdfValue('₹1,500 · approved', true), '₹1,500 | approved');
const samples = [
  ['one-item-no-gst', makeInvoice()],
  ['three-item-gst', makeInvoice({
    id: 'sample-gst', invoiceNumber: 'CEN/INV/SAMPLE/0002', subtotalPaise: 131000, discountPaise: 0, gstEnabled: true,
    cgstPaise: 11790, sgstPaise: 11790, totalTaxPaise: 23580, totalPaise: 154580, balancePaise: 154580,
    items: [item('gst-1', 'Website Development', 34500), item('gst-2', 'Search Engine Optimisation', 24500, 2), item('gst-3', 'Content Production', 52500)],
  })],
  ['partial-payment', makeInvoice({ id: 'sample-partial', invoiceNumber: 'CEN/INV/SAMPLE/0003', paidPaise: 15000, balancePaise: 19500 })],
  ['fully-paid', makeInvoice({ id: 'sample-paid', invoiceNumber: 'CEN/INV/SAMPLE/0004', status: 'PAID', paidPaise: 34500, balancePaise: 0 })],
  ['advance-invoice', makeInvoice({
    id: 'sample-advance', invoiceNumber: 'CEN/INV/SAMPLE/0005', invoiceType: 'ADVANCE_INVOICE', status: 'PART_PAID', paidPaise: 15000, balancePaise: 19500,
    advanceRequestSnapshot: { requestedPaise: 20000, receivedPaise: 15000, balancePaise: 5000, dueDate: '2027-01-05' },
  })],
  ['long-description-multipage', makeInvoice({
    id: 'sample-long', invoiceNumber: 'CEN/INV/SAMPLE/0006', gstEnabled: true, gstType: 'INTER_STATE', subtotalPaise: 4200000,
    igstPaise: 756000, totalTaxPaise: 756000, totalPaise: 4956000, balancePaise: 4956000,
    items: Array.from({ length: 42 }, (_, index) => item(`long-${index + 1}`, `Sample Service ${index + 1}: ${'long scope description including design, implementation, testing, review and final delivery requirements '.repeat(2)}`, 100000)),
  })],
];

const outputDir = path.resolve('output/pdf/invoice-final-samples');
if (process.env.WRITE_SAMPLE_PDFS === '1') fs.mkdirSync(outputDir, { recursive: true });
for (const [name, fixture] of samples) {
  const bytes = await generateInvoicePdf(fixture, symbol);
  const pdf = await PDFDocument.load(bytes);
  assert.ok(Math.abs(pdf.getPage(0).getWidth() - 595.28) < 0.1, `${name}: A4 width`);
  assert.ok(Math.abs(pdf.getPage(0).getHeight() - 841.89) < 0.1, `${name}: A4 height`);
  assert.ok(bytes.length > 10000, `${name}: embedded Cenexa symbol and fonts`);
  assert.ok(pdf.getPageCount() >= 1, `${name}: at least one page`);
  if (name === 'long-description-multipage') assert.ok(pdf.getPageCount() > 1, 'long invoice paginates');
  if (process.env.WRITE_SAMPLE_PDFS === '1') fs.writeFileSync(path.join(outputDir, `Cenexa-${name}.pdf`), bytes);
}
console.log('PASS: A4 invoice renderer covers one-item, multi-item GST, partial, paid, advance and long-description cases.');
