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

const { generateAgreementPdf } = require(path.resolve('src/lib/pdf/agreement-pdf.ts'));
const { generateInvoicePdf } = require(path.resolve('src/lib/pdf/invoice-pdf.ts'));
const { generatePaymentReceiptPdf } = require(path.resolve('src/lib/pdf/payment-receipt-pdf.ts'));
const { sanitizePdfValue } = require(path.resolve('src/lib/pdf/text.ts'));
const cenexaLogo = new Uint8Array(fs.readFileSync(path.resolve('public/images/cenexa-horizontal.png')));
assert.equal(sanitizePdfValue('Cenexa Systems \u2013 Sample'), 'Cenexa Systems - Sample');
assert.equal(sanitizePdfValue('Sample Document \u2014 Not for execution'), 'Sample Document - Not for execution');
assert.equal(sanitizePdfValue('\u20b91,500 \u00b7 approved'), 'Rs. 1,500 | approved');
const baseAgreement = {
  agreementCode: 'SAMPLE-AGR-0001', versionNumber: 1, name: 'Website and Hosting Commercial Schedule', status: 'DRAFT', businessDivision: 'WEB_DEV',
  effectiveFrom: '2026-12-01', endDate: '2027-11-30', paymentTermsDays: 14, renewalType: 'MANUAL',
  projectName: 'Sample E-commerce Website', projectCode: 'SAMPLE-PRJ-0001', projectDescription: 'Design and handover of the sample ecommerce website.',
  companyName: 'Cenexa Systems – Sample', legalName: 'Sample Document — Not for execution', customerName: 'Sample Customer', customerCode: 'SAMPLE-CUS-0001',
  components: [
    { title: 'Website Development', description: 'Design and development.', model: 'ONE_TIME', frequency: 'ONE_TIME', amountPaise: 5000000, unitRatePaise: 5000000, quantity: 1, firstBillingDate: '2026-12-01', billingTrigger: 'Scheduled date', division: 'WEB_DEV' },
    { title: 'Hosting and Maintenance', description: 'Annual hosting.', model: 'RECURRING', frequency: 'YEARLY', amountPaise: 600000, unitRatePaise: 600000, quantity: 1, firstBillingDate: '2027-12-01', billingTrigger: 'Scheduled date', division: 'WEB_DEV' },
  ],
};
const agreementBytes = await generateAgreementPdf(baseAgreement);
const agreement = await PDFDocument.load(agreementBytes);
assert.equal(agreement.getPageCount(), 1);
assert.ok(agreementBytes.length > 1500);
const draftBytes = await generateAgreementPdf({ ...baseAgreement, components: [] });
const draft = await PDFDocument.load(draftBytes);
assert.equal(draft.getPageCount(), 1);
assert.ok(draftBytes.length > 1200);

const invoiceBytes = await generateInvoicePdf({
  id: 'sample-invoice', invoiceNumber: 'SAMPLE-INV-0001', customerId: 'sample-customer', customerName: 'Sample Customer',
  businessDivision: 'WEB_DEV', invoiceType: 'TAX_INVOICE', status: 'PENDING', subtotalPaise: 5000000, discountPaise: 0,
  gstEnabled: false, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalTaxPaise: 0, totalPaise: 5000000,
  paidPaise: 0, balancePaise: 5000000, advanceAppliedPaise: 0, issueDate: '2026-12-01', dueDate: '2026-12-15',
  paymentTerms: 'Due within 14 days', termsAndConditions: 'Sample terms only.', projectId: 'sample-project', agreementId: 'sample-agreement',
  projectReference: 'SAMPLE-PRJ-0001 Sample project', agreementReference: 'SAMPLE-AGR-0001',
  companySnapshot: { companyName: 'Cenexa Systems – Sample', legalName: 'Sample Only', address: 'Sample business address, Tamil Nadu, India', email: 'billing@example.invalid', phone: '+91 90000 00000', gstin: '33AAAAA0000A1Z5', bankAccountHolder: 'Cenexa Systems Sample', bankName: 'Sample Bank', accountNumber: '00000000', ifscCode: 'SAMPLE0001', upiId: 'cenexa.sample@upi' },
  customerSnapshot: { companyName: 'Sample Customer', code: 'SAMPLE-CUS-0001', billingAddress: 'Sample customer address, Tamil Nadu', phone: '+91 91111 11111', gstin: '33BBBBB0000B1Z5' },
  items: [{ id: 'sample-item', invoiceId: 'sample-invoice', description: 'Website development', ratePaise: 5000000, quantity: 1, billingTimeline: 'ONE_TIME', amountPaise: 5000000 }],
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
}, cenexaLogo);
const invoicePdf = await PDFDocument.load(invoiceBytes);
assert.equal(invoicePdf.getPageCount(), 1);
assert.ok(Math.abs(invoicePdf.getPage(0).getWidth() - 595.28) < 0.1, 'invoice uses A4 portrait width');
assert.ok(Math.abs(invoicePdf.getPage(0).getHeight() - 841.89) < 0.1, 'invoice uses A4 portrait height');
assert.ok(invoiceBytes.length > 10_000, 'the official high resolution Cenexa logo is embedded');

const discountedTaxBytes = await generateInvoicePdf({
  id: 'sample-invoice-discounted-gst', invoiceNumber: 'SAMPLE-INV-0003', customerId: 'sample-customer', customerName: 'Sample Customer',
  businessDivision: 'WEB_DEV', invoiceType: 'TAX_INVOICE', status: 'PENDING', subtotalPaise: 10000000, discountPaise: 1000000,
  gstEnabled: true, gstType: 'INTER_STATE', gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 1620000, totalTaxPaise: 1620000, totalPaise: 10620000,
  paidPaise: 0, balancePaise: 10620000, advanceAppliedPaise: 0, issueDate: '2026-12-01', dueDate: '2026-12-15',
  discountType: 'PERCENTAGE', discountValue: 10,
  companySnapshot: { companyName: 'Cenexa Systems – Sample', legalName: 'Sample Only', bankAccountHolder: 'Sample Account Holder', bankName: 'Sample Bank', accountNumber: '00000000', ifscCode: 'SAMPLE0001', upiId: 'cenexa.sample@upi' },
  customerSnapshot: { companyName: 'Sample Customer', billingAddress: 'Sample customer address', gstin: '27BBBBB0000B1Z5' },
  items: [{ id: 'sample-item-discounted-gst', invoiceId: 'sample-invoice-discounted-gst', description: 'Sample digital implementation', ratePaise: 10000000, quantity: 1, billingTimeline: 'ONE_TIME', amountPaise: 10000000 }],
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
}, cenexaLogo);
const discountedTaxPdf = await PDFDocument.load(discountedTaxBytes);
assert.equal(discountedTaxPdf.getPageCount(), 1, 'discounted GST invoice fits one A4 page');
assert.ok(discountedTaxBytes.length > 10_000, 'discounted GST invoice embeds the approved Cenexa logo');

const manyServices = Array.from({ length: 42 }, (_, index) => ({ id: `sample-item-${index}`, invoiceId: 'sample-invoice', description: `Sample service ${index + 1} - extended scope description that wraps correctly across multiple lines`, ratePaise: 100000, quantity: 1, billingTimeline: 'ONE_TIME', amountPaise: 100000 }));
const multipageBytes = await generateInvoicePdf({
  id: 'sample-invoice-multipage', invoiceNumber: 'SAMPLE-INV-0002', customerId: 'sample-customer', customerName: 'Sample Customer',
  businessDivision: 'WEB_DEV', invoiceType: 'TAX_INVOICE', status: 'PENDING', subtotalPaise: 4200000, discountPaise: 0,
  gstEnabled: true, gstType: 'INTRA_STATE', gstRatePercent: 18, cgstPaise: 378000, sgstPaise: 378000, igstPaise: 0, totalTaxPaise: 756000, totalPaise: 4956000,
  paidPaise: 0, balancePaise: 4956000, issueDate: '2026-12-01', dueDate: '2026-12-15',
  companySnapshot: { companyName: 'Cenexa Systems – Sample', legalName: 'Sample Only' }, customerSnapshot: { companyName: 'Sample Customer' }, items: manyServices,
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
}, cenexaLogo);
assert.ok((await PDFDocument.load(multipageBytes)).getPageCount() > 1, 'long invoices paginate');

const receiptBytes = await generatePaymentReceiptPdf({
  companyName: 'Cenexa Systems – Sample', customerName: 'Sample Customer', paymentNumber: 'SAMPLE-PAY-0001',
  paymentDate: '2026-12-01', paymentMode: 'BANK_TRANSFER', amountPaise: 250000, allocationLabel: 'Recorded invoice receipt',
  linkedDocument: 'SAMPLE-INV-0001', remainingBalancePaise: 250000,
}, cenexaLogo);
assert.equal((await PDFDocument.load(receiptBytes)).getPageCount(), 1);
if (process.env.WRITE_SAMPLE_PDFS === '1') {
  const outputDirectory = path.resolve('output/pdf');
  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(path.join(outputDirectory, 'Cenexa-Tax-Invoice-Sample-Preview.pdf'), invoiceBytes);
  fs.writeFileSync(path.join(outputDirectory, 'Cenexa-Tax-Invoice-GST-Discount-Sample-Preview.pdf'), discountedTaxBytes);
  fs.writeFileSync(path.join(outputDirectory, 'Cenexa-Tax-Invoice-Multipage-Sample-Preview.pdf'), multipageBytes);
  fs.writeFileSync(path.join(outputDirectory, 'Cenexa-Payment-Receipt-Sample-Preview.pdf'), receiptBytes);
}
console.log('PASS: Agreement with Unicode labels, incomplete draft, invoice, and recorded-payment receipt PDFs render as valid one-page PDFs.');
