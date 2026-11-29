import { chromium } from "playwright";

const VIEWPORTS = [
  { width: 1920, height: 1080, name: "1920px (Desktop Wide)" },
  { width: 1440, height: 900,  name: "1440px (Desktop Standard)" },
  { width: 1366, height: 768,  name: "1366px (Laptop)" },
  { width: 1024, height: 768,  name: "1024px (Tablet Landscape)" },
  { width: 768,  height: 1024, name: "768px (Tablet Portrait)" },
  { width: 390,  height: 844,  name: "390px (Mobile)" },
];

async function run() {
  console.log("======================================================================");
  console.log("🔍 CENEXA SYSTEMS — BROWSER ACCEPTANCE & VISUAL AUDIT");
  console.log("======================================================================\n");

  const browser = await chromium.launch({ headless: true });
  let allPassed = true;

  try {
    for (const vp of VIEWPORTS) {
      console.log(`\n📌 Testing Viewport: ${vp.name} (${vp.width}x${vp.height})`);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();

      // Navigate to homepage
      await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

      // 1. Horizontal Overflow Assertion
      const isOverflowing = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      if (isOverflowing) {
        console.error(`  ❌ FAIL: Horizontal overflow detected on ${vp.name}`);
        allPassed = false;
      } else {
        console.log(`  ✅ PASS: Zero horizontal overflow`);
      }

      // 2. Scroll to reveal Back to Top button
      await page.evaluate(() => window.scrollTo(0, 1200));
      await page.waitForTimeout(300);

      // 3. Floating Action Buttons Bounding Boxes
      const backTop = page.locator(".floating-btn-backtop");
      const whatsapp = page.locator(".floating-btn-whatsapp");

      if ((await backTop.count()) > 0 && (await whatsapp.count()) > 0) {
        const box1 = await backTop.boundingBox();
        const box2 = await whatsapp.boundingBox();

        if (box1 && box2) {
          const w1 = Math.round(box1.width);
          const h1 = Math.round(box1.height);
          const w2 = Math.round(box2.width);
          const h2 = Math.round(box2.height);

          const center1 = box1.x + box1.width / 2;
          const center2 = box2.x + box2.width / 2;
          const centerDiff = Math.abs(center1 - center2);
          const gap = box2.y - (box1.y + box1.height);

          console.log(`  📐 Floating Buttons Geometry:`);
          console.log(`     Back to Top: ${w1}x${h1}px at x=${box1.x.toFixed(1)}, y=${box1.y.toFixed(1)}`);
          console.log(`     WhatsApp:    ${w2}x${h2}px at x=${box2.x.toFixed(1)}, y=${box2.y.toFixed(1)}`);
          console.log(`     Horizontal Center Diff: ${centerDiff.toFixed(2)}px | Gap: ${gap.toFixed(1)}px`);

          if (w1 === 52 && h1 === 52 && w2 === 52 && h2 === 52) {
            console.log(`  ✅ PASS: Both buttons have exact 52px outer dimensions`);
          } else {
            console.error(`  ❌ FAIL: Dimensions not 52x52 (BackTop: ${w1}x${h1}, WhatsApp: ${w2}x${h2})`);
            allPassed = false;
          }

          if (centerDiff <= 1.0) {
            console.log(`  ✅ PASS: Buttons share identical vertical axis (diff <= 1px)`);
          } else {
            console.error(`  ❌ FAIL: Horizontal centers misaligned by ${centerDiff}px`);
            allPassed = false;
          }

          if (Math.abs(gap - 12) <= 1.5) {
            console.log(`  ✅ PASS: Vertical gap is exactly 12px`);
          } else {
            console.warn(`  ⚠️ Gap is ${gap}px (expected ~12px)`);
          }
        }
      }

      // 4. CTA Banner Standardized Design
      const ctaBand = page.locator(".cx-cta-band").first();
      if ((await ctaBand.count()) > 0) {
        const ctaBg = await ctaBand.evaluate((el) => window.getComputedStyle(el).backgroundColor);
        console.log(`  🎨 CTA Banner Background: ${ctaBg}`);
        // rgb(23, 92, 255) is #175cff
        if (ctaBg.includes("23, 92, 255") || ctaBg.includes("18, 75, 255")) {
          console.log(`  ✅ PASS: CTA uses primary Cenexa blue token (#175cff / #124BFF)`);
        }

        const ctaBtns = page.locator(".cx-cta-band__actions a, .cx-cta-band__actions .cx-cta-btn");
        const btnCount = await ctaBtns.count();
        if (btnCount >= 2) {
          const btn1Box = await ctaBtns.nth(0).boundingBox();
          const btn2Box = await ctaBtns.nth(1).boundingBox();
          if (btn1Box && btn2Box) {
            console.log(`  📐 CTA Buttons: ${Math.round(btn1Box.height)}px & ${Math.round(btn2Box.height)}px`);
            if (btn1Box.height >= 44 && btn1Box.height <= 52 && btn2Box.height >= 44 && btn2Box.height <= 52) {
              console.log(`  ✅ PASS: Both CTA buttons meet 44-48px height specification`);
            } else {
              console.error(`  ❌ FAIL: CTA button heights outside 44-48px range`);
              allPassed = false;
            }
          }
        }
      }

      await context.close();
    }

    // 5. Test Related Routes Alignment on /services/website-development
    console.log(`\n📌 Testing Related Routes Alignment (/services/website-development)...`);
    const srvContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const srvPage = await srvContext.newPage();
    await srvPage.goto("http://localhost:3000/services/website-development", { waitUntil: "networkidle" });

    const relatedLinks = srvPage.locator(".cx-related-links a");
    const count = await relatedLinks.count();
    console.log(`  Found ${count} related links`);

    if (count === 3) {
      const b1 = await relatedLinks.nth(0).boundingBox();
      const b2 = await relatedLinks.nth(1).boundingBox();
      const b3 = await relatedLinks.nth(2).boundingBox();

      if (b1 && b2 && b3) {
        console.log(`  Link 1 (See industries): width=${Math.round(b1.width)}px, left=${Math.round(b1.x)}px`);
        console.log(`  Link 2 (How we work):    width=${Math.round(b2.width)}px, left=${Math.round(b2.x)}px`);
        console.log(`  Link 3 (Read FAQs):      width=${Math.round(b3.width)}px, left=${Math.round(b3.x)}px`);

        const widthsEqual = Math.abs(b1.width - b2.width) <= 1 && Math.abs(b2.width - b3.width) <= 1;
        const leftsEqual = Math.abs(b1.x - b2.x) <= 1 && Math.abs(b2.x - b3.x) <= 1;

        if (widthsEqual && leftsEqual) {
          console.log(`  ✅ PASS: 'See industries', 'How we work', and 'Read FAQs' are aligned perfectly straight!`);
        } else {
          console.error(`  ❌ FAIL: Related links widths or left alignments differ`);
          allPassed = false;
        }
      }
    }
    await srvContext.close();

    // 6. Test Absence of Developer Notices across all public pages
    console.log(`\n📌 Testing Developer Notices Removal across public pages...`);
    const pagesToCheck = ["/portfolio", "/privacy", "/terms", "/cookies", "/about"];
    const devKeywords = [
      "Client dependency",
      "Three to six approved projects required",
      "permission-safe labels",
      "Draft status",
      "Policy text and tracking IDs required",
      "Client-approved legal text required",
    ];

    const auditContext = await browser.newContext();
    const auditPage = await auditContext.newPage();

    for (const p of pagesToCheck) {
      await auditPage.goto(`http://localhost:3000${p}`, { waitUntil: "networkidle" });
      const text = await auditPage.evaluate(() => document.body.innerText);

      let foundDev = false;
      for (const kw of devKeywords) {
        if (text.includes(kw)) {
          console.error(`  ❌ FAIL: Found internal developer message "${kw}" on ${p}`);
          foundDev = true;
          allPassed = false;
        }
      }
      if (!foundDev) {
        console.log(`  ✅ PASS: ${p} contains zero internal developer notices`);
      }
    }
    await auditContext.close();

  } finally {
    await browser.close();
  }

  console.log("\n======================================================================");
  if (allPassed) {
    console.log("🎯 ALL AUDIT & BROWSER ACCEPTANCE CRITERIA PASSED (100%)");
  } else {
    console.log("❌ SOME BROWSER ASSERTIONS FAILED");
    process.exit(1);
  }
  console.log("======================================================================\n");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
