import { chromium } from "playwright";
import fs from "node:fs";

const baseUrl = "http://localhost:3000";
const outputDir = "docs/verification/cenexa-upgrade";
const viewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];
const publicRoutes = [
  "/",
  "/services/website-development",
  "/services/billing-software",
  "/services/ai-automation",
  "/services/whatsapp-chatbot",
  "/services/digital-marketing",
  "/services/custom-software",
  "/industries",
  "/portfolio",
  "/about",
];
const heroRoutes = [
  "/services/website-development",
  "/services/billing-software",
  "/services/ai-automation",
  "/services/whatsapp-chatbot",
  "/services/digital-marketing",
  "/services/custom-software",
  "/industries",
  "/portfolio",
  "/about",
];
const bannedPublicCopy = [
  "demonstration prototype",
  "demonstration projects",
  "client dependency",
  "temporary route-completeness placeholder",
  "demo interface / not a live system",
  "demo data",
];

fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
async function dismissCookieBanner(page) {
  const reject = page.getByRole("button", { name: "Reject" });
  if (await reject.count()) await reject.first().click();
}

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto(`${baseUrl}/services/website-development`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    await page.evaluate(() => document.fonts.ready);
    const serviceHero = await page.locator(".cx-page-hero__illustration").count();
    const serviceImageLoaded = serviceHero > 0 && await page.locator(".cx-page-hero__illustration").evaluate((image) => image.complete && image.naturalWidth > 0);
    const serviceHeroBox = serviceHero > 0 ? await page.locator(".cx-page-hero__illustration").boundingBox() : null;
    const serviceOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    await page.evaluate(() => document.fonts.ready);
    const work = page.locator("#work");
    await work.scrollIntoViewIfNeeded();
    const workCards = page.locator(".selected-work-card");
    const workCardCount = await workCards.count();
    const workImageCount = await workCards.locator("img").count();
    const workImageLoadedStates = [];
    for (let index = 0; index < workCardCount; index += 1) {
      await workCards.nth(index).scrollIntoViewIfNeeded();
      await page.waitForTimeout(50);
      workImageLoadedStates.push(await workCards.nth(index).locator("img").evaluate((image) => image.complete && image.naturalWidth > 0));
    }
    const workImagesLoaded = workImageCount === 6 && workImageLoadedStates.every(Boolean);
    const workOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const workText = await work.innerText();
    const publicText = await page.locator("body").innerText();
    const bannedCopyFound = bannedPublicCopy.filter((copy) => publicText.toLowerCase().includes(copy));

    if (viewport.width === 1440) {
      await page.goto(`${baseUrl}/services/website-development`, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: `${outputDir}/service-website-development-1440.png` });
      for (const route of ["/industries", "/portfolio", "/about"]) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
        await dismissCookieBanner(page);
        await page.screenshot({ path: `${outputDir}/${route.slice(1)}-hero-1440.png` });
      }
    }
    if (viewport.width === 1280) {
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.locator("#work").scrollIntoViewIfNeeded();
      await dismissCookieBanner(page);
      await page.locator("#work").screenshot({ path: `${outputDir}/selected-work-1280.png` });
    }
    if (viewport.width === 1024) {
      await page.goto(`${baseUrl}/services/billing-software`, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: `${outputDir}/service-billing-software-1024.png` });
    }
    if (viewport.width === 768) {
      await page.goto(`${baseUrl}/services/ai-automation`, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: `${outputDir}/service-ai-automation-768.png` });
    }
    if (viewport.width === 390) {
      await page.goto(`${baseUrl}/services/custom-software`, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: `${outputDir}/service-custom-software-390.png` });
    }

    results.push({
      viewport: `${viewport.width}x${viewport.height}`,
      serviceHero: serviceHero === 1 && serviceImageLoaded && Boolean(serviceHeroBox?.width && serviceHeroBox.height),
      selectedWork: workCardCount === 6 && workImagesLoaded,
      noOverflow: !serviceOverflow && !workOverflow,
      noBannedCopy: bannedCopyFound.length === 0,
      errors,
      selectedWorkText: workText.replace(/\s+/g, " ").slice(0, 140),
    });

    await context.close();
  }

  const heroContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const heroPage = await heroContext.newPage();
  for (const route of heroRoutes) {
    await heroPage.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
    await heroPage.waitForTimeout(200);
    const image = heroPage.locator(".cx-page-hero__illustration");
    const count = await image.count();
    const loaded = count === 1 && await image.evaluate((node) => node.complete && node.naturalWidth > 0);
    const box = count === 1 ? await image.boundingBox() : null;
    results.push({ route, heroImage: loaded && Boolean(box?.width && box.height) });
  }
  await heroContext.close();

  for (const route of publicRoutes) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
    const text = (await page.locator("body").innerText()).toLowerCase();
    const found = bannedPublicCopy.filter((copy) => text.includes(copy));
    results.push({ route, publicCopyClean: found.length === 0, found });
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify(results, null, 2));
if (results.some((result) => result.serviceHero === false || result.selectedWork === false || result.noOverflow === false || result.noBannedCopy === false || result.publicCopyClean === false || result.errors?.length)) {
  process.exitCode = 1;
}
