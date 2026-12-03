import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:3005";
const ARTIFACT_DIR =
  "C:/Users/motis/.gemini/antigravity/brain/1c71a06e-6b07-4470-99f5-f82e36c11127";

const EXPECTED_SHORTCODES = ["De_seSvz016", "DgNUK9oS39X", "DfeyBhGJqTb"];

async function run() {
  const browser = await chromium.launch({ headless: true });

  try {
    // ------------------------------------------------------------------
    // 1. Public Homepage: Consent Gate, Placement, Geometry & Embeds
    // ------------------------------------------------------------------
    console.log("\n📌 [1] Verifying Public Homepage (#creative-showcase)...");
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    await page.goto(`${BASE_URL}`, { waitUntil: "networkidle" });

    // Check section sequence: Selected Work -> How We Work -> Instagram Reels -> Google Reviews
    const sequenceOk = await page.evaluate(() => {
      const ids = ["work", "process", "creative-showcase", "reviews", "testimonials"];
      const tops = ids.map((id) => {
        const el = document.getElementById(id);
        return el ? el.getBoundingClientRect().top + window.scrollY : -1;
      });
      return {
        tops,
        inOrder:
          tops.every((t) => t >= 0) &&
          tops[0] < tops[1] &&
          tops[1] < tops[2] &&
          tops[2] < tops[3] &&
          tops[3] < tops[4],
      };
    });
    if (!sequenceOk.inOrder) {
      throw new Error(`Homepage section sequence incorrect: ${JSON.stringify(sequenceOk)}`);
    }
    console.log("  ✅ Section sequence verified: Selected Work -> How We Work -> Instagram Reels -> Google Reviews -> Video Testimonials");

    // Verify 0 iframes loaded BEFORE consent
    const preConsentIframes = await page.locator("#creative-showcase iframe").count();
    if (preConsentIframes !== 0) {
      throw new Error(`Expected 0 Instagram iframes before consent, found ${preConsentIframes}`);
    }
    console.log("  ✅ Privacy check passed: 0 Instagram embed iframes loaded before consent");

    await page.evaluate(() => document.getElementById("creative-showcase")?.scrollIntoView({ behavior: "instant" }));
    await page.waitForTimeout(300);

    // Verify 3 cards in 9:16 aspect ratio
    const cards = page.locator("#creative-showcase .cx-reel-card");
    const cardCount = await cards.count();
    if (cardCount !== 3) {
      throw new Error(`Expected 3 reel cards, got ${cardCount}`);
    }
    for (let i = 0; i < 3; i++) {
      const box = await cards.nth(i).locator(".aspect-\\[9\\/16\\]").boundingBox();
      const ratio = box.width / box.height;
      if (Math.abs(ratio - 9 / 16) > 0.03) {
        throw new Error(`Card ${i} aspect ratio is ${ratio.toFixed(3)}, expected 9:16 (${(9 / 16).toFixed(3)})`);
      }
    }
    console.log("  ✅ All 3 reel cards maintain 9:16 vertical aspect ratio");

    // Accept cookies to trigger official Instagram embed loading
    const acceptBtn = page.locator("#cookie-consent-banner button", { hasText: "Accept all" });
    if ((await acceptBtn.count()) > 0) {
      await acceptBtn.click();
    } else {
      // Fallback: click Load Instagram Reel on all 3
      const loadBtns = page.locator("#creative-showcase button", { hasText: "Load Instagram Reel" });
      for (let i = 0; i < (await loadBtns.count()); i++) {
        await loadBtns.nth(0).click();
      }
    }

    await page.waitForTimeout(2500);
    const postConsentIframes = await page.locator("#creative-showcase iframe").count();
    if (postConsentIframes !== 3) {
      throw new Error(`Expected 3 Instagram embed iframes after consent, got ${postConsentIframes}`);
    }
    for (let i = 0; i < 3; i++) {
      const src = await page.locator("#creative-showcase iframe").nth(i).getAttribute("src");
      if (!src?.includes(EXPECTED_SHORTCODES[i])) {
        throw new Error(`Iframe ${i} src "${src}" missing shortcode ${EXPECTED_SHORTCODES[i]}`);
      }
      console.log(`  ✅ Official Instagram embed loaded: ${src}`);
    }

    // Check iframe inspectability / frame content
    for (const sc of EXPECTED_SHORTCODES) {
      const frame = page.frames().find((f) => f.url().includes(sc));
      if (frame) {
        const title = await frame.title().catch(() => "(cross-origin)");
        console.log(`  🎬 Frame active for ${sc}: ${frame.url()} | title: ${title}`);
      }
    }

    await page.locator("#creative-showcase").screenshot({
      path: `${ARTIFACT_DIR}/reels-homepage-desktop.png`,
    });
    await ctx.close();

    // ------------------------------------------------------------------
    // 2. Responsive Overflow Checks (1440px, 768px, 390px)
    // ------------------------------------------------------------------
    console.log("\n📌 [2] Verifying Responsive Layouts & Zero Overflow...");
    for (const width of [1440, 768, 390]) {
      const vpCtx = await browser.newContext({ viewport: { width, height: 900 } });
      const vpPage = await vpCtx.newPage();
      await vpPage.goto(`${BASE_URL}`, { waitUntil: "networkidle" });
      const overflow = await vpPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      if (overflow) {
        throw new Error(`Horizontal overflow detected at ${width}px`);
      }
      if (width === 390) {
        await vpPage.evaluate(() => document.getElementById("creative-showcase")?.scrollIntoView({ behavior: "instant" }));
        await vpPage.waitForTimeout(300);
        await vpPage.locator("#creative-showcase").screenshot({
          path: `${ARTIFACT_DIR}/reels-homepage-mobile.png`,
        });
      }
      console.log(`  ✅ Zero horizontal overflow at ${width}px`);
      await vpCtx.close();
    }

    // ------------------------------------------------------------------
    // 3. Admin Management (/admin/website/reels) & Persistence Verification
    // ------------------------------------------------------------------
    console.log("\n📌 [3] Verifying Admin Reels Management & Persistence...");
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();

    // Authenticate via demo-login API inside browser context
    await adminPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "networkidle" });
    await adminPage.evaluate(async () => {
      await fetch("/api/auth/demo-login", { method: "POST" });
    });

    await adminPage.goto(`${BASE_URL}/admin/website/reels`, { waitUntil: "networkidle" });
    await adminPage.waitForTimeout(500);

    const statusText = await adminPage.locator("body").innerText();
    if (!statusText.includes("3 of 3 reels")) {
      throw new Error(`Expected "3 of 3 reels" in admin UI`);
    }
    console.log("  ✅ Admin UI loaded with 3 of 3 reels visible");

    await adminPage.screenshot({
      path: `${ARTIFACT_DIR}/reels-admin-panel.png`,
    });

    // Test A: Disable 3rd reel -> verify homepage shows 2 reels after reload
    const disableBtns = adminPage.locator("button", { hasText: "Enabled" });
    await disableBtns.nth(2).click();
    await adminPage.waitForTimeout(400);

    await adminPage.goto(`${BASE_URL}`, { waitUntil: "networkidle" });
    const countAfterDisable = await adminPage.locator("#creative-showcase .cx-reel-card").count();
    if (countAfterDisable !== 2) {
      throw new Error(`Expected 2 reels on homepage after disabling 1, got ${countAfterDisable}`);
    }
    console.log("  ✅ Disabling 1 reel persisted: homepage renders 2 reels after reload");

    // Re-enable 3rd reel
    await adminPage.goto(`${BASE_URL}/admin/website/reels`, { waitUntil: "networkidle" });
    await adminPage.waitForTimeout(300);
    await adminPage.locator("button", { hasText: "Disabled" }).first().click();
    await adminPage.waitForTimeout(400);

    // Test B: Disable entire section -> verify homepage hides #creative-showcase
    await adminPage.locator("button", { hasText: "Disable Section" }).click();
    await adminPage.waitForTimeout(400);

    await adminPage.goto(`${BASE_URL}`, { waitUntil: "networkidle" });
    const sectionCountWhenDisabled = await adminPage.locator("#creative-showcase").count();
    if (sectionCountWhenDisabled !== 0) {
      throw new Error("Expected #creative-showcase to be removed when section is disabled");
    }
    console.log("  ✅ Disabling entire section persisted: #creative-showcase removed from homepage");

    // Restore section enabled
    await adminPage.goto(`${BASE_URL}/admin/website/reels`, { waitUntil: "networkidle" });
    await adminPage.waitForTimeout(300);
    await adminPage.locator("button", { hasText: "Enable Section" }).click();
    await adminPage.waitForTimeout(400);

    // Test C: Reorder (move 2nd reel up) -> verify order updates on homepage -> restore
    await adminPage.locator("button[title='Move up']").nth(1).click();
    await adminPage.waitForTimeout(400);

    await adminPage.goto(`${BASE_URL}`, { waitUntil: "networkidle" });
    const firstLinkHref = await adminPage.locator("#creative-showcase .cx-reel-card a").first().getAttribute("href");
    if (!firstLinkHref?.includes("DgNUK9oS39X")) {
      throw new Error(`Expected reordered first reel to be DgNUK9oS39X, got ${firstLinkHref}`);
    }
    console.log("  ✅ Reordering persisted: DgNUK9oS39X moved to first position on homepage");

    // Restore original order (move 2nd reel back up -> De_seSvz016 first)
    await adminPage.goto(`${BASE_URL}/admin/website/reels`, { waitUntil: "networkidle" });
    await adminPage.waitForTimeout(300);
    await adminPage.locator("button[title='Move up']").nth(1).click();
    await adminPage.waitForTimeout(400);

    await adminCtx.close();
    console.log("\n🎯 ALL INSTAGRAM REELS SHOWCASE ACCEPTANCE TESTS PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error("❌ REELS VERIFICATION FAILED:", err);
  process.exit(1);
});
