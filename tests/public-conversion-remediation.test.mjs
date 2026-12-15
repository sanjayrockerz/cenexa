import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(`${base}/careers`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  assert.equal(await page.getByRole('heading', { name: 'Build real projects. Grow your career.' }).count(), 1);
  assert.equal(await page.getByRole('heading', { name: 'Find your internship track' }).count(), 1);
  assert.equal(await page.getByRole('heading', { name: 'Application details' }).count(), 1);
  assert.equal(await page.locator('#main-content').evaluate(element => element.scrollWidth <= element.clientWidth), true, 'mobile Careers page must not overflow');
  assert.equal(await page.getByText('cenexasystems@gmail.com').count() > 0, true);
  assert.equal(await page.getByRole('heading', { name: /Full-Time Positions/ }).count(), 0);

  await page.getByRole('button', { name: 'Reject', exact: true }).click().catch(() => {});
  const firstApply = page.getByRole('button', { name: 'Apply for this track' }).first();
  await firstApply.click();
  assert.equal(await page.getByLabel('Preferred internship track').inputValue(), 'Full Stack Web Development');
  await page.getByLabel('Preferred internship track').selectOption('Meta Ads Management');
  await page.getByLabel('Full name').fill('UI Synthetic Applicant');
  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByLabel('Email address').blur();
  assert.equal(await page.getByLabel('Email address').evaluate(input => input.validity.valid), false);
  await page.getByLabel('Email address').fill('synthetic@example.com');
  await page.getByLabel('Phone number').fill('bad');
  await page.getByLabel('Phone number').blur();
  assert.equal(await page.getByLabel('Phone number').evaluate(input => input.validity.valid), false);

  await page.route('**/api/public/internships', route => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, applicationCode: 'APP-2026-SYNTHETIC-001', fullName: 'UI Synthetic Applicant', roleApplied: 'Meta Ads Management', createdAt: '2026-12-15T12:00:00.000Z' }) }));
  await page.getByLabel('Phone number').fill('+91 99999 11111');
  await page.getByLabel('College or institution').fill('Synthetic Test College');
  await page.locator('input[type=file]').setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nsynthetic test only') });
  await page.getByLabel(/consent/i).check();
  await page.getByRole('button', { name: /Submit application/ }).click();
  await page.getByRole('dialog').waitFor({ state: 'visible' });
  assert.equal(await page.getByText('APP-2026-SYNTHETIC-001').isVisible(), true);
  assert.equal(await page.getByText('Meta Ads Management', { exact: true }).count() > 0, true);
  const internshipWa = await page.getByRole('link', { name: 'Continue on WhatsApp' }).getAttribute('href');
  assert.ok(internshipWa.includes('wa.me/919994981576'));
  assert.ok(decodeURIComponent(internshipWa).includes('APP-2026-SYNTHETIC-001'));
  await page.unroute('**/api/public/internships');

  await page.goto(`${base}/contact`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  assert.equal(await page.getByText('cenexasystems@gmail.com').count() > 0, true);
  const generalWa = await page.locator('a[aria-label="Chat with Cenexa Systems on WhatsApp"]').first().getAttribute('href');
  assert.ok(decodeURIComponent(generalWa).includes("I'm interested in exploring your technology and digital solutions"));
  const serviceSamples = [
    ['website-development', 'professional website'],
    ['billing-software', 'Billing and POS software'],
    ['custom-software', 'custom software solution'],
    ['ai-automation', 'AI automation'],
    ['whatsapp-chatbot', 'WhatsApp chatbot'],
    ['digital-marketing', 'Facebook and Instagram advertising'],
  ];
  for (const [slug, expectedText] of serviceSamples) {
    await page.goto(`${base}/services/${slug}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    const serviceWa = await page.getByRole('link', { name: 'Ask on WhatsApp' }).getAttribute('href');
    assert.ok(serviceWa.includes('wa.me/919994981576'));
    assert.ok(decodeURIComponent(serviceWa).includes(expectedText), `${slug} message must describe the selected service`);
  }
  await page.goto(`${base}/contact`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.getByPlaceholder('Your name').fill('UI Synthetic Enquiry');
  await page.getByPlaceholder('name@company.com').fill('enquiry@example.com');
  await page.getByPlaceholder('Phone number').fill('9999999999');
  await page.getByPlaceholder('Your goals, requirements and preferred timeline...').fill('Please share options for a business website.');
  await page.locator('input[type="checkbox"]').last().check();
  await page.route('**/api/inquiries', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Synthetic persistence failure.' }) }));
  await page.getByRole('button', { name: 'Submit Consultation Request' }).click();
  assert.equal(await page.getByText('Synthetic persistence failure.').isVisible(), true);
  assert.equal(await page.getByRole('dialog').count(), 0, 'failure must not show success dialog');
  assert.equal(await page.getByPlaceholder('Your name').inputValue(), 'UI Synthetic Enquiry');
  await page.unroute('**/api/inquiries');
  await page.route('**/api/inquiries', route => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, inquiry: { reference: 'INQ-20261215-SYNTHETIC', name: 'UI Synthetic Enquiry', email: 'enquiry@example.com', services: ['Website Development'], message: 'Please share options for a business website.', createdAt: '2026-12-15T12:00:00.000Z' } }) }));
  await page.getByRole('button', { name: 'Submit Consultation Request' }).click();
  await page.getByRole('dialog').waitFor({ state: 'visible' });
  assert.equal(await page.getByText('INQ-20261215-SYNTHETIC').isVisible(), true);
  const enquiryWa = await page.getByRole('link', { name: 'Continue on WhatsApp' }).getAttribute('href');
  assert.ok(decodeURIComponent(enquiryWa).includes('INQ-20261215-SYNTHETIC'));
  assert.ok(decodeURIComponent(enquiryWa).includes('enquiry@example.com'));
  await page.unroute('**/api/inquiries');

  const invalidFile = await page.request.post(`${base}/api/public/internships`, { multipart: { fullName: 'Synthetic Applicant', roleApplied: 'Full Stack Web Development', college: 'Synthetic College', phone: '9999999999', email: 'synthetic@example.com', submissionId: 'bb3b96c5-64d1-482a-b31f-598ce72c1ce3', consent: 'true', resume: { name: 'resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') } } });
  assert.equal(invalidFile.status(), 400);
  assert.match((await invalidFile.json()).error, /valid PDF/i);
  const unauthorizedResume = await page.request.get(`${base}/api/admin/internships/resume?path=admin-uploads%2Ftest.pdf`);
  assert.equal(unauthorizedResume.status(), 401);

  assert.deepEqual(errors, [], 'no uncaught client errors');
  console.log('PASS Careers responsive layout, track preselection, client validation, stubbed success UI, WhatsApp reference, contact email, inquiry failure retention, save-confirmation UI, invalid PDF rejection, unauthorized resume denial. Database persistence and administrator retrieval were not simulated as runtime success.');
} finally {
  await browser.close();
}
