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
  companySnapshot: { companyName: 'Cenexa Systems – Sample', legalName: 'Sample Only', bankName: 'Sample Bank', accountNumber: '00000000', ifscCode: 'SAMPLE0001' },
  customerSnapshot: { companyName: 'Sample Customer', code: 'SAMPLE-CUS-0001' },
  items: [{ id: 'sample-item', invoiceId: 'sample-invoice', description: 'Website development', ratePaise: 5000000, quantity: 1, billingTimeline: 'ONE_TIME', amountPaise: 5000000 }],
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
});
assert.equal((await PDFDocument.load(invoiceBytes)).getPageCount(), 1);

const receiptBytes = await generatePaymentReceiptPdf({
  companyName: 'Cenexa Systems – Sample', customerName: 'Sample Customer', paymentNumber: 'SAMPLE-PAY-0001',
  paymentDate: '2026-12-01', paymentMode: 'BANK_TRANSFER', amountPaise: 250000, allocationLabel: 'Recorded invoice receipt',
  linkedDocument: 'SAMPLE-INV-0001', remainingBalancePaise: 250000,
});
assert.equal((await PDFDocument.load(receiptBytes)).getPageCount(), 1);
console.log('PASS: Agreement with Unicode labels, incomplete draft, invoice, and recorded-payment receipt PDFs render as valid one-page PDFs.');
