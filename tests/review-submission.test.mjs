import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_URL || 'http://127.0.0.1:3001';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base, { waitUntil: 'networkidle', timeout: 45000 });
  const section = page.locator('#reviews');
  assert.equal(await section.locator('img').count(), 1, 'single combined review image');
  assert.equal(await section.locator('.cx-review-card').count(), 0, 'no individual demonstration cards');
  await page.waitForFunction(() => document.querySelector('#reviews img')?.getAttribute('src')?.includes('website-review-images'), null, { timeout: 15000 });
  const image = section.locator('img');
  assert.ok((await image.getAttribute('src')).includes('website-review-images'), 'admin managed storage image is live');
  assert.equal(await section.getByRole('link', { name: 'View Google Reviews' }).getAttribute('href'), 'https://share.google/afPmW5Ljmsc8yZzxy');
  assert.equal(await section.getByRole('link', { name: 'Write a Google Review' }).count(), 0, 'no unverified direct write link');
  const response = await page.request.post(`${base}/api/reviews`, { data: { customerName: 'Demo', reviewText: 'Fake review', rating: 5 } });
  assert.equal(response.status(), 405, 'public API cannot invent a Google review');
  console.log('Review image, listing link, and demo submission protection passed.');
  await page.close();
} finally { await browser.close(); }
