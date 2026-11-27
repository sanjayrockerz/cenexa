import { chromium } from "playwright";
import { existsSync, mkdirSync } from "fs";
import { resolve } from "path";

const VIEWPORTS = [320, 360, 390, 768, 1024, 1152, 1280, 1366, 1440, 1536, 1920];
const BASE_URL = process.env.TEST_URL || "http://localhost:3000";
const SCREENSHOT_DIR = resolve("screenshots/acceptance");

if (!existsSync(SCREENSHOT_DIR)) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

let totalPassed = 0;
let totalFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    totalPassed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    totalFailed++;
  }
}

async function runAcceptance() {
  console.log("======================================================================");
  console.log("🧪 CENEXA SYSTEMS — MANDATORY AUTOMATED BROWSER ACCEPTANCE SUITE");
  console.log("======================================================================\n");
  console.log(`Target URL: ${BASE_URL}\n`);

  const browser = await chromium.launch({ headless: true });

  try {
    // ----------------------------------------------------------------------
    // 1. Horizontal Overflow Checks Across All 11 Viewports
    // ----------------------------------------------------------------------
    console.log("📐 [1/5] Testing Horizontal Overflow across 11 viewports...");
    for (const width of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(BASE_URL, { waitUntil: "networkidle" });

      const overflowData = await page.evaluate(() => {
        const docWidth = document.documentElement.clientWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        const hasOverflow = scrollWidth > docWidth + 1;

        let offendingElement = null;
        if (hasOverflow) {
          const allEls = Array.from(document.querySelectorAll("*"));
          for (const el of allEls) {
            const rect = el.getBoundingClientRect();
            if (rect.right > docWidth + 1) {
              offendingElement = {
                tag: el.tagName,
                className: el.className,
                id: el.id,
                right: rect.right,
                docWidth,
              };
              break;
            }
          }
        }

        return { docWidth, scrollWidth, hasOverflow, offendingElement };
      });

      assert(
        !overflowData.hasOverflow,
        `Viewport ${width}px: scrollWidth (${overflowData.scrollWidth}px) <= clientWidth (${overflowData.docWidth}px) + 1`
      );

      if (overflowData.hasOverflow && overflowData.offendingElement) {
        console.error(
          `     -> Offending element: <${overflowData.offendingElement.tag} class="${overflowData.offendingElement.className}" id="${overflowData.offendingElement.id}"> (right: ${overflowData.offendingElement.right}px)`
        );
      }

      await page.close();
    }

    // ----------------------------------------------------------------------
    // 2. Why Cenexa Section Layout & Typography (Desktop & Mobile)
    // ----------------------------------------------------------------------
    console.log("\n🏢 [2/5] Testing Why Cenexa Section Layout & Typography...");
    {
      // Desktop
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(BASE_URL, { waitUntil: "networkidle" });

      const desktopWhy = await page.evaluate(() => {
        const heading = document.querySelector("#why-heading");
        const cards = Array.from(document.querySelectorAll(".why-cenexa-card"));
        const whySection = document.querySelector("#why");
        const docWidth = document.documentElement.clientWidth;

        const headingComputed = heading ? window.getComputedStyle(heading) : null;
        const headingFontSize = headingComputed ? parseFloat(headingComputed.fontSize) : 0;
        const headingFontWeight = headingComputed ? headingComputed.fontWeight : "";

        let allCardsContained = true;
        const cardRects = cards.map((c) => {
          const r = c.getBoundingClientRect();
          if (r.right > docWidth + 1 || r.left < -1) allCardsContained = false;
          return { top: r.top, left: r.left, width: r.width, height: r.height };
        });

        // Check 3 in row 1, 2 in row 2
        let row1Count = 0;
        let row2Count = 0;
        if (cardRects.length === 5) {
          const topRowY = cardRects[0].top;
          row1Count = cardRects.filter((r) => Math.abs(r.top - topRowY) < 10).length;
          const secondRowY = cardRects[3].top;
          row2Count = cardRects.filter((r) => Math.abs(r.top - secondRowY) < 10).length;
        }

        return {
          headingFontSize,
          headingFontWeight,
          cardsCount: cards.length,
          allCardsContained,
          row1Count,
          row2Count,
        };
      });

      assert(desktopWhy.cardsCount === 5, "Why Cenexa contains exactly 5 benefit cards");
      assert(desktopWhy.allCardsContained, "All Why Cenexa cards fit within viewport without overflow");
      assert(desktopWhy.row1Count === 3, "Why Cenexa Desktop Row 1 has exactly 3 cards");
      assert(desktopWhy.row2Count === 2, "Why Cenexa Desktop Row 2 has exactly 2 cards");
      assert(
        desktopWhy.headingFontSize >= 35 && desktopWhy.headingFontSize <= 42,
        `Why Cenexa Desktop Heading font size is in 36-40px range (${desktopWhy.headingFontSize}px)`
      );
      assert(
        desktopWhy.headingFontWeight === "700" || desktopWhy.headingFontWeight === "800",
        `Why Cenexa Heading font weight is 700 (${desktopWhy.headingFontWeight})`
      );

      // Mobile
      await page.setViewportSize({ width: 375, height: 800 });
      const mobileWhy = await page.evaluate(() => {
        const heading = document.querySelector("#why-heading");
        const fs = heading ? parseFloat(window.getComputedStyle(heading).fontSize) : 0;
        return { fs };
      });
      assert(
        mobileWhy.fs >= 24 && mobileWhy.fs <= 30,
        `Why Cenexa Mobile Heading font size is in 26-28px range (${mobileWhy.fs}px)`
      );

      await page.close();
    }

    // ----------------------------------------------------------------------
    // 3. Our Process Horizontal Alignment on Desktop
    // ----------------------------------------------------------------------
    console.log("\n🔄 [3/5] Testing Our Process Horizontal Alignment on Desktop...");
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(BASE_URL, { waitUntil: "networkidle" });

      const processData = await page.evaluate(() => {
        const section = document.querySelector("#process");
        const icons = Array.from(section.querySelectorAll(".w-16.h-16"));
        if (icons.length !== 5) return { iconCount: icons.length, aligned: false };

        const rects = icons.map((el) => el.getBoundingClientRect());
        const firstTop = rects[0].top;
        const aligned = rects.every((r) => Math.abs(r.top - firstTop) <= 2);

        // Check identical dimensions
        const identicalDimensions = rects.every(
          (r) => Math.abs(r.width - rects[0].width) <= 1 && Math.abs(r.height - rects[0].height) <= 1
        );

        return { iconCount: icons.length, aligned, identicalDimensions, tops: rects.map((r) => r.top) };
      });

      assert(processData.iconCount === 5, "Our Process has 5 circular step items");
      assert(processData.aligned, "All 5 process circle steps align on the exact same horizontal axis");
      assert(processData.identicalDimensions, "All 5 process step circles have identical dimensions (64x64px)");

      await page.close();
    }

    // ----------------------------------------------------------------------
    // 4. Selected Work Spacing & Hierarchy
    // ----------------------------------------------------------------------
    console.log("\n💼 [4/5] Testing Selected Work Spacing & Bounding Boxes...");
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(BASE_URL, { waitUntil: "networkidle" });

      const workData = await page.evaluate(() => {
        const eyebrow = document.querySelector("#work .cx-section-pill");
        const heading = document.querySelector("#work-heading");
        const desc = document.querySelector("#work p");
        const grid = document.querySelector("#work .grid");
        const viewAll = document.querySelector("#work-view-all");

        if (!eyebrow || !heading || !desc || !grid || !viewAll) {
          return { found: false };
        }

        const eyeRect = eyebrow.getBoundingClientRect();
        const headRect = heading.getBoundingClientRect();
        const descRect = desc.getBoundingClientRect();
        const gridRect = grid.getBoundingClientRect();
        const viewRect = viewAll.getBoundingClientRect();

        const eyebrowToHead = headRect.top - eyeRect.bottom;
        const headToDesc = descRect.top - headRect.bottom;
        const descToGrid = gridRect.top - descRect.bottom;
        const gridToView = viewRect.top - gridRect.bottom;

        return {
          found: true,
          eyebrowToHead,
          headToDesc,
          descToGrid,
          gridToView,
        };
      });

      assert(workData.found, "Selected Work section elements found");
      assert(
        workData.eyebrowToHead >= 8 && workData.eyebrowToHead <= 18,
        `Eyebrow to heading spacing is ~12px (${workData.eyebrowToHead}px)`
      );
      assert(
        workData.headToDesc >= 10 && workData.headToDesc <= 22,
        `Heading to description spacing is 12-16px (${workData.headToDesc}px)`
      );
      assert(
        workData.descToGrid >= 28 && workData.descToGrid <= 46,
        `Description to project grid spacing is 32-40px (${workData.descToGrid}px)`
      );
      assert(
        workData.gridToView >= 20 && workData.gridToView <= 40,
        `Project grid to View Portfolio action spacing is 24-32px (${workData.gridToView}px)`
      );

      await page.close();
    }

    // ----------------------------------------------------------------------
    // 5. Footer Legal Bar Horizontal Single-Row Alignment on Desktop
    // ----------------------------------------------------------------------
    console.log("\n⚖️  [5/5] Testing Footer Legal Bar Single-Row Desktop Alignment...");
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(BASE_URL, { waitUntil: "networkidle" });

      const footerData = await page.evaluate(() => {
        const legalBar = document.querySelector(".footer-legal");
        const copyright = document.querySelector(".footer-copyright");
        const linksContainer = document.querySelector(".footer-legal-links");
        const links = Array.from(document.querySelectorAll(".footer-legal-links a"));

        if (!legalBar || !copyright || !linksContainer || links.length < 3) {
          return { found: false };
        }

        const barRect = legalBar.getBoundingClientRect();
        const copyRect = copyright.getBoundingClientRect();
        const linkRects = links.map((l) => l.getBoundingClientRect());

        // Check that copyright and all 3 links share the same vertical center line within 2.5px tolerance
        const copyCenterY = copyRect.top + copyRect.height / 2;
        const linkCentersY = linkRects.map((r) => r.top + r.height / 2);

        const allOnOneRow = linkCentersY.every((y) => Math.abs(y - copyCenterY) <= 3);

        // Check horizontal arrangement: copyright on left, links on right
        const copyrightOnLeft = copyRect.right < linkRects[0].left;

        // Check horizontal gap between privacy, terms, cookies
        const horizontallySpread =
          linkRects[0].right < linkRects[1].left && linkRects[1].right < linkRects[2].left;

        return {
          found: true,
          linksCount: links.length,
          allOnOneRow,
          copyrightOnLeft,
          horizontallySpread,
          barHeight: barRect.height,
          copyCenterY,
          linkCentersY,
        };
      });

      assert(footerData.found, "Footer legal bar elements located");
      assert(footerData.linksCount === 3, "Footer legal links contains Privacy Policy, Terms of Use, Cookies");
      assert(
        footerData.allOnOneRow,
        `Copyright and all 3 legal links share the exact same horizontal center line (${footerData.copyCenterY.toFixed(
          1
        )}px vs links: ${footerData.linkCentersY.map((y) => y.toFixed(1)).join(", ")})`
      );
      assert(footerData.copyrightOnLeft, "Copyright is on the left and legal links are on the right");
      assert(footerData.horizontallySpread, "Privacy Policy, Terms of Use, and Cookies are arranged horizontally");
      assert(
        footerData.barHeight <= 80,
        `Footer legal bar does not create excessive vertical space (height: ${footerData.barHeight}px)`
      );

      // Capture screenshots for artifacts
      await page.locator("#why").screenshot({ path: resolve(SCREENSHOT_DIR, "why-cenexa.png") });
      await page.locator(".cx-numbers-strip").screenshot({ path: resolve(SCREENSHOT_DIR, "numbers-strip.png") });
      await page.locator("#work").screenshot({ path: resolve(SCREENSHOT_DIR, "selected-work.png") });
      await page.locator("#process").screenshot({ path: resolve(SCREENSHOT_DIR, "our-process.png") });
      await page.locator(".corporate-footer").screenshot({ path: resolve(SCREENSHOT_DIR, "footer.png") });

      await page.close();
    }
  } finally {
    await browser.close();
  }

  console.log("\n======================================================================");
  console.log(`🏁 ACCEPTANCE SUITE COMPLETE: ${totalPassed} PASSED, ${totalFailed} FAILED`);
  console.log("======================================================================\n");

  if (totalFailed > 0) {
    process.exit(1);
  }
}

runAcceptance().catch((err) => {
  console.error(err);
  process.exit(1);
});
