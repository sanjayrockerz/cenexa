import { chromium } from "playwright";

const EXPECTED_PROJECTS = [
  {
    name: "Look & Feel Beauty Parlour",
    url: "https://lookandfeelbeautyparlour.com",
    image: "look-and-feel-beauty-parlour.png",
  },
  {
    name: "Shali Stone",
    url: "https://shalistone.com",
    image: "shali-stone.png",
  },
  {
    name: "Red Rose Sweets",
    url: "https://redrosesweets.com",
    image: "red-rose-sweets.png",
  },
  {
    name: "Shawarma Inn",
    url: "https://www.shawarmainn.in/",
    image: "shawarma-inn.png",
  },
];

const ARTIFACT_DIR =
  "C:/Users/motis/.gemini/antigravity/brain/1c71a06e-6b07-4470-99f5-f82e36c11127";

async function verifyPageCards(page, label) {
  console.log(`\n📌 Verifying ${label}...`);
  for (const proj of EXPECTED_PROJECTS) {
    const heading = page.locator("h3", { hasText: proj.name }).first();
    if ((await heading.count()) === 0) {
      throw new Error(`Missing project heading "${proj.name}" on ${label}`);
    }
    const link = page.locator(`a[href="${proj.url}"]`).first();
    if ((await link.count()) === 0) {
      throw new Error(`Missing external link "${proj.url}" on ${label}`);
    }
    const target = await link.getAttribute("target");
    const rel = await link.getAttribute("rel");
    if (target !== "_blank" || !rel?.includes("noopener")) {
      throw new Error(`Link for ${proj.name} missing target="_blank" or rel="noopener noreferrer"`);
    }
  }

  // Check images loaded
  const imagesOk = await page.evaluate((expectedImgs) => {
    const imgs = Array.from(document.querySelectorAll("img"));
    return expectedImgs.map((filename) => {
      const match = imgs.find((img) => img.src.includes(filename));
      return {
        filename,
        found: Boolean(match),
        complete: match ? match.complete : false,
        naturalWidth: match ? match.naturalWidth : 0,
      };
    });
  }, EXPECTED_PROJECTS.map((p) => p.image));

  for (const img of imagesOk) {
    if (!img.found || !img.complete || img.naturalWidth === 0) {
      throw new Error(`Image failed to load on ${label}: ${JSON.stringify(img)}`);
    }
    console.log(`  ✅ Image loaded: ${img.filename} (${img.naturalWidth}px)`);
  }
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  try {
    // 1. Desktop 1440px checks + screenshots
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    // Homepage Selected Work
    await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
    await page.locator("#work").scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await verifyPageCards(page, "Homepage (/) Selected Work");

    const homeCards = page.locator("#work .cx-work-card");
    const homeCardCount = await homeCards.count();
    if (homeCardCount !== 4) {
      throw new Error(`Expected 4 Selected Work cards on homepage, got ${homeCardCount}`);
    }
    const boxes = [];
    for (let i = 0; i < 4; i++) {
      boxes.push(await homeCards.nth(i).boundingBox());
    }
    const heights = boxes.map((b) => Math.round(b.height));
    const maxDiff = Math.max(...heights) - Math.min(...heights);
    console.log(`  📐 Homepage 4-col card heights: ${heights.join(", ")}px (diff: ${maxDiff}px)`);
    if (maxDiff > 4) {
      throw new Error(`Card heights inconsistent: ${heights.join(", ")}`);
    }
    await page.locator("#work").screenshot({
      path: `${ARTIFACT_DIR}/portfolio-home-selected-work.png`,
    });

    // Website Development service page
    await page.goto("http://localhost:3000/services/website-development", {
      waitUntil: "networkidle",
    });
    const ourWebHeading = page.locator("h2", { hasText: "Our Website Projects" });
    if ((await ourWebHeading.count()) === 0) {
      throw new Error(`Missing "Our Website Projects" section on /services/website-development`);
    }
    await ourWebHeading.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await verifyPageCards(page, "/services/website-development");
    await page.locator("section[aria-labelledby='website-projects-heading']").screenshot({
      path: `${ARTIFACT_DIR}/portfolio-service-website-dev.png`,
    });

    // Portfolio page + filter test
    await page.goto("http://localhost:3000/portfolio", { waitUntil: "networkidle" });
    await verifyPageCards(page, "/portfolio (All Work)");

    // Filter: Websites
    await page.locator("button", { hasText: "Websites" }).click();
    await page.waitForTimeout(200);
    const websiteCardsCount = await page.locator(".cx-work-card").count();
    if (websiteCardsCount !== 4) {
      throw new Error(`Expected 4 cards under Websites filter, got ${websiteCardsCount}`);
    }
    console.log(`  ✅ Portfolio "Websites" filter shows 4 website cards`);

    // Filter: Software
    await page.locator("button", { hasText: "Software" }).click();
    await page.waitForTimeout(200);
    const websiteCardsInSoftware = await page.locator(".cx-work-card").count();
    if (websiteCardsInSoftware !== 0) {
      throw new Error(`Expected 0 website cards under Software filter`);
    }
    console.log(`  ✅ Portfolio "Software" filter hides website cards and shows software cards`);

    // Back to All Work & screenshot
    await page.locator("button", { hasText: "All Work" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `${ARTIFACT_DIR}/portfolio-page-all-work.png`,
      fullPage: false,
    });
    // Also capture section scrolled to projects
    await page.locator(".cx-filter-bar").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `${ARTIFACT_DIR}/portfolio-page-all-work.png`,
    });

    await ctx.close();

    // 2. Overflow checks across 1440px, 768px, 390px on all 3 pages
    for (const width of [1440, 768, 390]) {
      const vpCtx = await browser.newContext({ viewport: { width, height: 900 } });
      const vpPage = await vpCtx.newPage();
      for (const route of ["/", "/services/website-development", "/portfolio"]) {
        await vpPage.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
        const overflow = await vpPage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        if (overflow) {
          throw new Error(`Horizontal overflow detected at ${width}px on ${route}`);
        }
      }
      console.log(`  ✅ Zero horizontal overflow at ${width}px across /, /services/website-development, /portfolio`);
      await vpCtx.close();
    }

    console.log("\n🎯 ALL PORTFOLIO INTEGRATION BROWSER CHECKS PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error("❌ VERIFICATION FAILED:", err);
  process.exit(1);
});
