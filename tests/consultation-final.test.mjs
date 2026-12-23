import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_URL || 'http://127.0.0.1:3001';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}/contact`, { waitUntil: 'networkidle', timeout: 45000 });
  const country = page.locator('select').filter({ has: page.locator('option[value="India"]') });
  const dial = page.getByLabel('Country Dial Code');
  assert.equal(await country.inputValue(), 'India');
  assert.equal(await dial.inputValue(), '+91');
  await country.selectOption('Singapore');
  assert.equal(await dial.inputValue(), '+65');
  await country.selectOption('India');
  assert.equal(await dial.inputValue(), '+91');
  await page.getByRole('button', { name: /Continue on WhatsApp/ }).click();
  assert.ok(await page.getByText('Please provide your full name.').isVisible());
  await page.getByPlaceholder('Your name').fill('Browser Test');
  await page.getByPlaceholder('name@company.com').fill('browser-test@example.com');
  await page.getByPlaceholder('Phone number').fill('9999999999');
  await page.getByRole('checkbox').first().check();
  await page.getByPlaceholder('Your goals, requirements and preferred timeline...').fill('A consultation about a business website.');
  await page.locator('input[type="checkbox"]').last().check();
  let inquiryRequests = 0;
  page.on('request', request => { if (request.url().includes('/api/inquiries')) inquiryRequests += 1; });
  await page.context().route('https://wa.me/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp handoff check</title>' }));
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Continue on WhatsApp/ }).click();
  const popup = await popupPromise;
  await popup.waitForURL(/wa\.me\/919994981576/);
  assert.ok(new URL(popup.url()).searchParams.get('text').includes('Browser Test'));
  assert.ok(await page.getByRole('status').filter({ hasText: 'WhatsApp message is ready' }).isVisible());
  assert.equal(inquiryRequests, 0);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Consultation page overflow at ${width}px`);
  }
  console.log('Consultation country sync, validation, direct WhatsApp handoff, and no inquiry request passed.');
  await page.goto(`${base}/careers`, { waitUntil: 'networkidle', timeout: 45000 });
  assert.ok(await page.getByRole('button', { name: 'Submit application' }).isVisible());
  assert.ok(await page.getByText(/Cenexa Systems processing my application details and resume for internship recruitment/).isVisible());
  const response = await page.request.post(`${base}/api/public/internships`, { multipart: { fullName: 'Browser Test', roleApplied: 'Software Intern', college: 'Test College', phone: '9999999999', email: 'browser-test@example.com', consent: 'false' } });
  assert.equal(response.status(), 400);
  console.log('Internship form and consent validation passed.');
} finally { await browser.close(); }
