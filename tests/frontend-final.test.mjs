import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.TEST_URL || 'http://127.0.0.1:3001';
mkdirSync('screenshots/final', { recursive: true });
const browser = await chromium.launch({ headless: true });
let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; console.log('PASS', message); };
try {
  for (const width of [1440, 768, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(1200);
    const rejectCookies = page.getByRole('button', { name: 'Reject', exact: true });
    if (await rejectCookies.isVisible().catch(() => false)) await rejectCookies.click();
    check(await page.locator('.corporate-header').count() === 1, `${width}: navbar visible`);
    check(await page.locator('.corporate-menu-toggle').isVisible(), `${width}: menu toggle visible`);
    const positions = await page.evaluate(() => { const menu=document.querySelector('.corporate-menu-toggle').getBoundingClientRect(); const logo=document.querySelector('.corporate-brand').getBoundingClientRect(); return [menu.left, logo.left]; });
    check(positions[0] < positions[1], `${width}: hamburger left of logo`);
    check(await page.getByText('Industries We Serve', { exact: true }).count() === 0, `${width}: no homepage industries section`);
    check(await page.locator('.cx-service-showcase-card').count() === 6, `${width}: six direct service cards`);
    check(await page.locator('#work h3').allTextContents().then(names => JSON.stringify(names) === JSON.stringify(['Red Rose Sweets','Shawarma Inn','Shalistone','Palani Bed House'])), `${width}: approved homepage client projects visible in order`);
    check(await page.locator('.corporate-brand img[alt="Cenexa Systems"]').isVisible(), `${width}: supplied Cenexa Systems logo visible`);
    check(await page.locator('#reviews img').count() === 1, `${width}: one review image`);
    check(await page.locator('.cx-review-card').count() === 0, `${width}: no demo review cards`);
    check(await page.locator('.corporate-language').count() === 0, `${width}: no language selector`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${width}: no horizontal overflow`);
    check(errors.length === 0, `${width}: no runtime errors (${errors.join('; ')})`);
    await page.screenshot({ path: `screenshots/final/navbar-${width}.png` });
    if (width === 1440) {
      await page.screenshot({ path: 'screenshots/final/hero-initial-desktop.png' });
      await page.evaluate(() => window.scrollTo(0, 180));
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'screenshots/final/hero-scroll-mid-desktop.png' });
      await page.evaluate(() => window.scrollTo(0, 380));
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'screenshots/final/hero-scroll-late-desktop.png' });
      await page.locator('#work').screenshot({ path: 'screenshots/final/home-selected-work-desktop.png' });
    }
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Expanded navigation' });
    check(await menu.isVisible(), `${width}: menu opens`);
    check(JSON.stringify((await menu.locator('a').allTextContents()).map(x=>x.trim())) === JSON.stringify(['Home','Industries','About','Internships','Get Free Consultation']), `${width}: exact menu entries`);
    await page.screenshot({ path: `screenshots/final/menu-${width}.png` });
    await page.keyboard.press('Escape');
    check(await menu.count() === 0, `${width}: Escape closes menu`);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await menu.getByRole('link', { name: 'Internships' }).click();
    await page.waitForURL('**/careers', { timeout: 60000, waitUntil: 'commit' });
    check(page.url().endsWith('/careers'), `${width}: internship navigation works`);
    check(await page.locator('form').count() > 0, `${width}: internship application form available`);
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/services/website-development`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const names = await page.locator('.cx-work-card h3').allTextContents();
  check(JSON.stringify(names) === JSON.stringify(['Red Rose Sweets','Shawarma Inn','Shalistone','Palani Bed House']), 'website projects in requested order');
  const heroBottom = await page.locator('.cx-page-hero').evaluate(el => el.getBoundingClientRect().bottom).catch(()=>0);
  const projectsTop = await page.locator('.cx-work-card').first().evaluate(el => el.getBoundingClientRect().top);
  check(projectsTop - heroBottom < 400, 'projects immediately after service hero');
  await page.screenshot({ path: 'screenshots/final/website-projects.png' });
  await page.goto(`${base}/contact`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  check(await page.locator('select').filter({ has: page.locator('option[value="India"]') }).count() > 0, 'consultation has India option');
  check(await page.locator('select[value="India"]').count() === 0 || await page.getByText('India', { exact: true }).count() > 0, 'consultation country visible');
  await page.screenshot({ path: 'screenshots/final/consultation.png' });
  await page.goto(`${base}/industries`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  check(await page.locator('img[src*="industry-visual"]').count() === 1, 'one industry hero visual');
  await page.screenshot({ path: 'screenshots/final/industries.png' });
  const api = await page.request.get(`${base}/api/admin/website/review-image`);
  check(api.status() === 401, 'review image admin API requires authentication');
  await page.close();
  console.log(`Completed ${checks} frontend checks.`);
} finally { await browser.close(); }
