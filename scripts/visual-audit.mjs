import { chromium } from "playwright";
import { readdir, mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

// Run against a local server: node scripts/visual-audit.mjs baseline
const phase = process.argv[2] || "review";
const base = process.env.AUDIT_BASE_URL || "http://127.0.0.1:3100";
const output = path.resolve("..", "cenexa-visual-audit", phase);
const app = path.resolve("src/app");
const routes = [];
async function discover(dir, segments = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  if (entries.some((entry) => entry.isFile() && entry.name === "page.tsx")) routes.push(segments);
  for (const entry of entries) {
    if (entry.isDirectory() && entry.name !== "api" && !entry.name.startsWith("_")) {
      await discover(path.join(dir, entry.name), [...segments, entry.name]);
    }
  }
}
await discover(app);
const candidates = [process.env.AUDIT_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(Boolean);
let executablePath;
for (const candidate of candidates) {
  try { await access(candidate); executablePath = candidate; break; } catch { /* try next */ }
}
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
await mkdir(output, { recursive: true });
const results = [];
const recordRoutes = new Map();
let adminState;
if (process.env.AUDIT_EMAIL && process.env.AUDIT_PASSWORD) {
  const loginContext = await browser.newContext();
  const login = await loginContext.newPage();
  try {
    await login.goto(`${base}/admin/login`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await login.waitForFunction(() => {
      const form = document.querySelector("form");
      return form && Object.keys(form).some((key) => key.startsWith("__reactProps") && typeof form[key]?.onSubmit === "function");
    }, undefined, { timeout: 90000 });
    await login.locator('input[type="email"]').fill(process.env.AUDIT_EMAIL);
    await login.locator('input[type="password"]').fill(process.env.AUDIT_PASSWORD);
    await login.locator('form button[type="submit"]').click();
    await login.waitForURL((url) => url.pathname === "/admin", { timeout: 45000 });
    adminState = await loginContext.storageState();
  } catch (error) {
    console.error(`Administrator sign-in did not complete at ${new URL(login.url()).pathname}: ${String(error).split("\n")[0]}`);
  } finally { await loginContext.close(); }
}
const sizes = [{ name: "desktop", width: 1440, height: 900 }, { name: "mobile", width: 390, height: 844 }];
if (!phase.startsWith("baseline")) sizes.push({ name: "tablet", width: 768, height: 1024 });
try {
  for (const segments of routes.sort((a, b) => a.join("/").localeCompare(b.join("/")))) {
    const route = `/${segments.filter((s) => !s.startsWith("(")).join("/")}`;
    if (process.env.AUDIT_ROUTE_PREFIX && !route.startsWith(process.env.AUDIT_ROUTE_PREFIX)) continue;
    const privateRoute = route.startsWith("/admin") || route === "/worker";
    if (process.env.AUDIT_SCOPE === "admin" && !privateRoute) continue;
    if (process.env.AUDIT_SCOPE === "public" && privateRoute) continue;
    const dynamic = segments.some((s) => s.startsWith("["));
    const target = dynamic ? recordRoutes.get(route) : route;
    if (!target) {
      results.push({ route, skipped: "Requires an existing record link or secure token" });
      continue;
    }
    if (privateRoute && !adminState && !process.env.AUDIT_STORAGE_STATE && !["/admin/login", "/worker/login"].includes(route)) {
      results.push({ route, skipped: "Authorized session required" });
      continue;
    }
    for (const size of sizes) {
      const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, ...(privateRoute && (adminState || process.env.AUDIT_STORAGE_STATE) ? { storageState: adminState || process.env.AUDIT_STORAGE_STATE } : {}) });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      try {
        const response = await page.goto(`${base}${target}`, { waitUntil: "domcontentloaded", timeout: 90000 });
        await page.waitForTimeout(700);
        if (privateRoute) {
          await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
          if (route === "/admin") {
            await page.getByText(/Recognized Revenue|No dashboard data is available/i).or(page.locator(".admin-dashboard-content [role=alert]")).first().waitFor({ timeout: 90000 }).catch(() => {});
          } else {
            await page.locator(".animate-pulse").first().waitFor({ state: "hidden", timeout: 30000 }).catch(() => {});
          }
          if (route === "/admin/customers" || route === "/admin/projects") {
            const prefix = `${route}/`;
            const href = await page.locator(`a[href^="${prefix}"]`).first().getAttribute("href", { timeout: 2000 }).catch(() => null);
            if (href && /^\/admin\/(customers|projects)\/[^/?#]+$/.test(href)) recordRoutes.set(`${route}/[id]`, href);
          }
        }
        if (!privateRoute && response?.ok()) {
          const height = await page.evaluate(() => document.documentElement.scrollHeight);
          for (let y = 0; y < height; y += Math.max(300, size.height * 0.8)) {
            await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
            await page.waitForTimeout(120);
          }
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.waitForTimeout(400);
        }
        const layout = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, title: document.title, headings: [...document.querySelectorAll("h1")].map((h) => h.textContent?.trim()) }));
        const name = `${route.replace(/^\//, "").replaceAll("/", "__") || "home"}-${size.name}.png`;
        await page.screenshot({ path: path.join(output, name), fullPage: !privateRoute, animations: "disabled", timeout: 30000 });
        results.push({ route, viewport: size.name, status: response?.status(), finalUrl: page.url(), ...layout, errors: [...new Set(errors)] });
      } catch (error) {
        results.push({ route, viewport: size.name, error: String(error), errors: [...new Set(errors)] });
      } finally { await context.close(); }
    }
    await writeFile(path.join(output, "audit.json"), JSON.stringify(results, null, 2));
  }
} finally { await browser.close(); }
await writeFile(path.join(output, "audit.json"), JSON.stringify(results, null, 2));
console.log(`Captured ${results.length} route/viewport entries in ${output}`);
