import { chromium } from "playwright";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

// Read-only browser checks. Set AUDIT_EMAIL and AUDIT_PASSWORD for admin views.
const base = process.env.AUDIT_BASE_URL || "http://127.0.0.1:3100";
const output = path.resolve("..", "cenexa-visual-audit", process.env.AUDIT_PHASE || "interactions");
const candidates = [process.env.AUDIT_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(Boolean);
let executablePath;
for (const candidate of candidates) {
  try { await access(candidate); executablePath = candidate; break; } catch { /* try next */ }
}
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
await mkdir(output, { recursive: true });
const results = [];
async function check(name, run) {
  try { await run(); results.push({ name, result: "passed" }); }
  catch (error) { results.push({ name, result: "failed", error: String(error).split("\n")[0] }); }
}
try {
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await mobile.newPage();
  await check("Mobile navigation", async () => {
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForLoadState("networkidle", { timeout: 30000 });
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("button", { name: "Services", exact: true }).click();
    assert(await page.getByRole("navigation", { name: "Expanded navigation" }).getByRole("link", { name: /Custom & Billing Software/ }).isVisible());
    await page.keyboard.press("Escape");
    assert(await page.getByRole("button", { name: "Open menu" }).isVisible());
    assert.equal(await page.locator("[data-scene-card]").count(), 6);
    await page.screenshot({ path: path.join(output, "home-mobile.png"), animations: "disabled" });
  });
  await check("Mobile project preview and fullscreen", async () => {
    await page.goto(`${base}/services/custom-billing-software`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.getByRole("button", { name: /View details for/ }).first().click();
    const dialog = page.getByRole("dialog");
    assert(await dialog.isVisible());
    const box = await dialog.boundingBox();
    assert(box && box.height <= 844 && box.width <= 390);
    const contentHeight = await dialog.evaluate((element) => [...element.children].reduce((height, child) => height + child.getBoundingClientRect().height, 0));
    assert(Math.abs(box.height - contentHeight) < 4, "Preview should fit its content");
    await page.screenshot({ path: path.join(output, "preview-mobile.png"), animations: "disabled" });
    await dialog.getByRole("button", { name: "Inspect fullscreen" }).click();
    assert(await dialog.getByRole("button", { name: "Exit fullscreen image viewer" }).isVisible());
    await dialog.getByRole("button", { name: "Exit fullscreen image viewer" }).click();
    await dialog.getByRole("button", { name: "Close project preview" }).click();
    assert(!(await dialog.isVisible()));
  });
  await check("Mobile consultation form", async () => {
    await page.goto(`${base}/contact`, { waitUntil: "domcontentloaded", timeout: 120000 });
    assert(await page.locator("form").first().isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));
    await page.locator("form").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, "consultation-mobile.png"), animations: "disabled" });
  });
  await check("Desktop hero scroll and service cards", async () => {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const hero = await desktop.newPage();
      await hero.goto(base, { waitUntil: "networkidle", timeout: 120000 });
      await hero.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
      await hero.waitForTimeout(2000);
      const cards = await hero.locator("[data-scene-card]").evaluateAll((elements) => elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, visible: getComputedStyle(element).visibility === "visible" };
      }));
      assert.equal(cards.length, 6);
      assert(cards.every((card) => card.visible));
      for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
        const [a, b] = [cards[i], cards[j]];
        assert(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y, "Service cards overlap");
      }
      await hero.screenshot({ path: path.join(output, "hero-desktop-scrolled.png") });
    } finally { await desktop.close(); }
  });
  if (process.env.AUDIT_EMAIL && process.env.AUDIT_PASSWORD) {
    await check("Admin sign in and dashboard", async () => {
      await page.goto(`${base}/admin/login`, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.waitForFunction(() => {
        const form = document.querySelector("form");
        return form && Object.keys(form).some((key) => key.startsWith("__reactProps") && typeof form[key]?.onSubmit === "function");
      }, undefined, { timeout: 90000 });
      await page.locator('input[type="email"]').fill(process.env.AUDIT_EMAIL);
      await page.locator('input[type="password"]').fill(process.env.AUDIT_PASSWORD);
      await page.locator('form button[type="submit"]').click();
      await page.waitForURL((url) => url.pathname === "/admin", { timeout: 60000 });
      await page.locator(".admin-dashboard-metric").first().waitFor({ timeout: 90000 });
      await page.screenshot({ path: path.join(output, "dashboard-mobile.png"), animations: "disabled" });
    });
    await check("Admin customer form", async () => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.waitForFunction(() => [...document.querySelectorAll("button")].some((button) =>
        /Add Customer/i.test(button.textContent || "") && Object.keys(button).some((key) =>
          key.startsWith("__reactProps") && typeof button[key]?.onClick === "function")
      ), undefined, { timeout: 90000 });
      await page.getByRole("button", { name: /Add Customer/i }).first().click({ timeout: 60000 });
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      await page.screenshot({ path: path.join(output, "customer-form-mobile.png"), animations: "disabled" });
      await page.keyboard.press("Escape");
      assert(!(await dialog.isVisible()));
    });
    await check("Admin invoice preview and workspace", async () => {
      await page.goto(`${base}/admin/finance/invoices`, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.getByRole("button", { name: "Print / View Invoice" }).first().click({ timeout: 90000 });
      const preview = page.getByRole("dialog", { name: "Invoice document preview" });
      await preview.waitFor();
      await page.screenshot({ path: path.join(output, "invoice-preview-mobile.png"), animations: "disabled" });
      await preview.getByRole("button", { name: "Close invoice preview" }).click();
      // Generate the existing read-only link without opening WhatsApp or sending a message.
      const issuedRow = page.getByRole("row").filter({ has: page.locator(".admin-status-badge").filter({ hasText: /^(Issued|Paid|Part Paid|Partially Paid|Pending|Overdue)$/i }) }).first();
      await page.evaluate(() => { window.open = () => null; });
      await issuedRow.getByRole("button", { name: "Share" }).click({ timeout: 30000 });
      const link = await page.getByRole("link", { name: "View invoice link" }).getAttribute("href", { timeout: 30000 });
      assert(link, "A secure invoice link is required for the public preview");
      const publicInvoice = await mobile.newPage();
      try {
        const sharedUrl = new URL(link);
        await publicInvoice.goto(`${base}${sharedUrl.pathname}${sharedUrl.search}`, { waitUntil: "domcontentloaded", timeout: 120000 });
        await publicInvoice.getByRole("link", { name: "Download invoice" }).waitFor();
        await publicInvoice.screenshot({ path: path.join(output, "public-invoice-mobile.png"), fullPage: true, animations: "disabled" });
      } finally { await publicInvoice.close(); }
      await page.getByRole("link", { name: "Create Invoice", exact: true }).click();
      await page.getByRole("heading", { name: "Invoice Workspace" }).waitFor();
      await page.screenshot({ path: path.join(output, "invoice-workspace-mobile.png"), animations: "disabled" });
    });
  }
  await mobile.close();
} finally { await browser.close(); }
await writeFile(path.join(output, "results.json"), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
if (results.some((result) => result.result === "failed")) process.exitCode = 1;
