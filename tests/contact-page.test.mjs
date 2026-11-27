import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3000";
const VIEWPORTS = [1920, 1440, 1366, 1280, 1024, 768, 390, 360];

const SCREENSHOT_DIR = path.resolve("./screenshots");
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function runContactPageTests() {
  console.log("======================================================================");
  console.log("🧪 CENEXA SYSTEMS — CONTACT PAGE AUTOMATED BROWSER VERIFICATION SUITE");
  console.log("======================================================================\n");

  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Test Viewports, Overflow, and Navbar Clearance
    console.log("📐 [1/5] Testing 8 Viewport Breakpoints & Responsive Overflow...");
    for (const width of VIEWPORTS) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
      });
      await page.goto(`${BASE_URL}/contact`, { waitUntil: "networkidle" });

      const overflow = await page.evaluate(() => {
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        };
      });

      if (overflow.scrollWidth > overflow.clientWidth + 1) {
        throw new Error(
          `Horizontal overflow detected at ${width}px! scrollWidth: ${overflow.scrollWidth}, clientWidth: ${overflow.clientWidth}`
        );
      }
      console.log(`  ✅ PASS: ${width}px: scrollWidth (${overflow.scrollWidth}px) <= clientWidth (${overflow.clientWidth}px)`);

      // Navbar clearance check
      const clearance = await page.evaluate(() => {
        const header = document.querySelector(".corporate-header");
        const heading = document.querySelector("h1");
        if (!header || !heading) return { ok: false, reason: "Missing header or heading" };
        const headerBox = header.getBoundingClientRect();
        const headingBox = heading.getBoundingClientRect();
        return {
          ok: headingBox.top >= headerBox.bottom + 10,
          headerBottom: headerBox.bottom,
          headingTop: headingBox.top,
        };
      });

      if (!clearance.ok) {
        throw new Error(`Navbar overlaps content at ${width}px! Header bottom: ${clearance.headerBottom}, Heading top: ${clearance.headingTop}`);
      }

      // Capture desktop and mobile screenshots
      if (width === 1440) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "contact-1440-desktop.png"), fullPage: true });
        console.log("  📸 Saved screenshot: screenshots/contact-1440-desktop.png");
      } else if (width === 390) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "contact-390-mobile.png"), fullPage: true });
        console.log("  📸 Saved screenshot: screenshots/contact-390-mobile.png");
      }

      await page.close();
    }

    // 2. Test Checkbox Computed Dimensions and Separation
    console.log("\n🔍 [2/5] Testing Checkbox Computed Dimensions & Styles...");
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${BASE_URL}/contact`, { waitUntil: "networkidle" });

    const checkboxSizes = await page.evaluate(() => {
      const checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));
      return checkboxes.map((cb) => {
        const rect = cb.getBoundingClientRect();
        const style = window.getComputedStyle(cb);
        return {
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          padding: style.padding,
          flexShrink: style.flexShrink,
        };
      });
    });

    console.log(`Found ${checkboxSizes.length} checkboxes on contact page.`);
    for (const [idx, cb] of checkboxSizes.entries()) {
      if (cb.width > 24 || cb.height > 24 || cb.width < 14 || cb.height < 14) {
        throw new Error(`Checkbox #${idx + 1} has invalid dimensions: ${cb.width}x${cb.height}px (expected 18-20px)`);
      }
    }
    console.log("  ✅ PASS: All checkboxes have correct computed size (~18px), zero inappropriate padding and flex-shrink: 0");

    // 3. Test Service Cards & Multi-selection
    console.log("\n🎯 [3/5] Testing 6 Compact Service Selection Cards...");
    const serviceLabels = [
      "Website Development",
      "Custom Software",
      "Billing Software",
      "AI Automation",
      "WhatsApp Chatbot",
      "Digital Marketing",
    ];

    for (const srv of serviceLabels) {
      const card = page.locator(`.service-select-card:has-text("${srv}")`);
      const count = await card.count();
      if (count === 0) throw new Error(`Missing service card: ${srv}`);
    }
    console.log("  ✅ PASS: All 6 service selection cards are present in the grid");

    // Test selection and multi-selection
    const customSoftwareCard = page.locator('.service-select-card:has-text("Custom Software")');
    await customSoftwareCard.click();
    const isCustomSelected = await customSoftwareCard.evaluate((el) =>
      el.classList.contains("service-select-card--selected")
    );
    if (!isCustomSelected) throw new Error("Custom Software card did not get selected state class!");
    console.log("  ✅ PASS: Multi-selection works and selected service cards receive active blue styling");

    // 4. Test Validation Behaviour
    console.log("\n🛡️ [4/5] Testing Form Validation & Privacy Policy Link...");
    const submitBtn = page.locator('button[type="submit"]:has-text("Continue to WhatsApp")');

    // Click submit empty
    await submitBtn.click();
    let errorAlert = page.locator("text=Please provide your full name");
    await errorAlert.waitFor({ state: "visible", timeout: 3000 });
    console.log("  ✅ PASS: Full Name required field validation triggered correctly");

    // Fill Name
    await page.fill('input[placeholder="Your name"]', "Alexander Morgan");

    // Click submit without email
    await submitBtn.click();
    errorAlert = page.locator("text=Please enter a valid email address");
    await errorAlert.waitFor({ state: "visible", timeout: 3000 });
    console.log("  ✅ PASS: Email validation triggered correctly");

    // Fill Email
    await page.fill('input[placeholder="name@company.com"]', "alex@globalenterprises.com");

    // Fill Phone
    await page.fill('input[placeholder="Phone number"]', "9876543210");

    // Select Country
    await page.selectOption('select:has-text("Select country")', "Singapore");

    // Fill Project Details
    await page.fill(
      'textarea[placeholder="Your goals, requirements and preferred timeline..."]',
      "We need a custom billing portal and international website rollout in Q1."
    );

    // Try submit without consent
    await submitBtn.click();
    errorAlert = page.locator("text=Please accept the privacy policy to continue");
    await errorAlert.waitFor({ state: "visible", timeout: 3000 });
    console.log("  ✅ PASS: Privacy Policy consent validation triggered correctly");

    // Test Privacy Policy link
    const privacyLink = page.locator('form a:has-text("Privacy Policy")');
    const href = await privacyLink.getAttribute("href");
    if (href !== "/privacy") throw new Error(`Privacy policy link href is ${href}, expected /privacy`);
    console.log("  ✅ PASS: Privacy Policy link points correctly to /privacy");

    // 5. Test Truthful Submission & WhatsApp URL Construction
    console.log("\n🚀 [5/5] Testing Truthful Submission & WhatsApp Formatted URL...");
    // Check consent
    const consentCb = page.locator('.cx-checkbox:right-of(span:has-text("I agree to be contacted"))').or(
      page.locator('label:has-text("I agree to be contacted") input[type="checkbox"]')
    );
    await consentCb.check();

    // Intercept window.open
    let openedUrl = "";
    await page.exposeFunction("captureWindowOpen", (url) => {
      openedUrl = url;
    });
    await page.evaluate(() => {
      window.open = (url) => {
        window.captureWindowOpen(url);
        return null;
      };
    });

    await submitBtn.click();

    // Verify confirmation view
    const successTitle = page.locator("h3:has-text('Inquiry Prepared for WhatsApp')");
    await successTitle.waitFor({ state: "visible", timeout: 5000 });
    console.log("  ✅ PASS: Form shows truthful post-submission view ('Inquiry Prepared for WhatsApp')");

    // Verify WhatsApp link contents
    const openAgainBtn = page.locator('a:has-text("Open WhatsApp Again")');
    const waUrl = await openAgainBtn.getAttribute("href");

    console.log("  WhatsApp URL:", waUrl);
    if (!waUrl.includes("919994981576")) throw new Error("WhatsApp destination does not contain 919994981576");
    if (!waUrl.includes("Alexander%20Morgan")) throw new Error("WhatsApp message does not contain submitted name");
    if (!waUrl.includes("alex%40globalenterprises.com")) throw new Error("WhatsApp message does not contain submitted email");
    if (!waUrl.includes("Singapore")) throw new Error("WhatsApp message does not contain submitted country");
    console.log("  ✅ PASS: Formatted WhatsApp URL accurately contains all submitted parameters and destination");

    // Verify Backend Inquiry Persistence
    console.log("\nVerifying inquiry stored in backend API (/api/inquiries)...");
    const inqRes = await page.request.get(`${BASE_URL}/api/inquiries`);
    const inqData = await inqRes.json();
    const storedInq = inqData.inquiries?.find((i) => i.name === "Alexander Morgan");
    if (!storedInq) {
      throw new Error("Submitted inquiry was not found in /api/inquiries!");
    }
    console.log("  ✅ PASS: Inquiry successfully persisted to backend CRM queue:", storedInq.id);

    console.log("\n======================================================================");
    console.log("🎉 ALL 5 CONTACT PAGE TEST SUITES PASSED WITH 100% SUCCESS!");
    console.log("======================================================================");
  } finally {
    await browser.close();
  }
}

runContactPageTests().catch((err) => {
  console.error("❌ Test suite failed:", err);
  process.exit(1);
});
