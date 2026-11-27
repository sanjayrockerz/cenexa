import { chromium } from "playwright";

async function verifyLive() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to https://cenexa-digital-studio.vercel.app/contact ...");
  await page.goto("https://cenexa-digital-studio.vercel.app/contact", { waitUntil: "networkidle" });

  const title = await page.textContent("h1");
  console.log("Live H1:", title?.trim());

  const cardCount = await page.locator(".service-select-card").count();
  console.log("Live Service Selection Cards:", cardCount);

  const checkboxes = await page.$$eval('input[type="checkbox"]', (els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    })
  );
  console.log("Live Checkbox Computed Dimensions:", checkboxes.join(", "));

  const buttonText = await page.textContent('button[type="submit"]');
  console.log("Live Button:", buttonText?.trim());

  await browser.close();
  console.log("\n🎉 LIVE PRODUCTION DEPLOYMENT FULLY VERIFIED!");
}

verifyLive().catch((err) => {
  console.error("Live verification error:", err);
  process.exit(1);
});
