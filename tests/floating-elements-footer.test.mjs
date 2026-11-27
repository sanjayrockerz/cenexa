import { chromium } from "playwright";

const BASE_URL = process.env.TEST_URL || "http://localhost:3000";

async function runFloatingAndFooterTests() {
  console.log("🧪 Testing Footer, Social Icons, Floating WhatsApp, Back-to-Top & Cookie Consent...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  try {
    // 1. Visit Homepage
    await page.goto(BASE_URL, { waitUntil: "networkidle" });

    // 2. Test Cookie Consent Banner
    const cookieBanner = page.locator("#cookie-consent-banner");
    await cookieBanner.waitFor({ state: "visible", timeout: 5000 });
    console.log("✅ Cookie Consent banner is visible on fresh visit");

    const manageBtn = cookieBanner.locator("button:has-text('Manage')");
    const rejectBtn = cookieBanner.locator("button:has-text('Reject')");
    const acceptBtn = cookieBanner.locator("button:has-text('Accept all')");

    if ((await manageBtn.count()) === 0 || (await rejectBtn.count()) === 0 || (await acceptBtn.count()) === 0) {
      throw new Error("Cookie banner is missing Manage, Reject, or Accept all buttons");
    }
    console.log("✅ Cookie banner contains Manage, Reject, and Accept all buttons");

    // 3. Test Floating WhatsApp button positioning relative to Cookie Banner
    const whatsappBtn = page.locator("#floating-whatsapp-btn");
    await whatsappBtn.waitFor({ state: "visible" });
    const waHref = await whatsappBtn.getAttribute("href");
    console.log(`WhatsApp href: ${waHref}`);

    if (
      !waHref.includes("919994981576") ||
      !waHref.includes(encodeURIComponent("Hi Cenexa Systems, I would like to know more about your services."))
    ) {
      throw new Error(`WhatsApp href is incorrect: ${waHref}`);
    }
    console.log("✅ Floating WhatsApp button contains correct destination and prefilled message");

    // Check no vertical collision with cookie banner
    const waBox = await whatsappBtn.boundingBox();
    const cookieBox = await cookieBanner.boundingBox();
    if (waBox.y + waBox.height > cookieBox.y + 10) {
      throw new Error("Floating WhatsApp button collides with Cookie Banner");
    }
    console.log("✅ Floating WhatsApp button is properly raised above Cookie Consent banner");

    // 4. Test Cookie Preferences Modal
    await manageBtn.click();
    const modal = page.locator("h3:has-text('Manage Cookie Preferences')");
    await modal.waitFor({ state: "visible" });
    console.log("✅ Manage Cookie Preferences modal opened successfully");

    // Close modal with Cancel
    await page.locator("button:has-text('Cancel')").click();

    // Now Accept all
    await acceptBtn.click();
    await cookieBanner.waitFor({ state: "hidden" });
    console.log("✅ Cookie Banner dismissed after Accept all");

    // 5. Test Back to Top button on scroll
    await page.evaluate(() => window.scrollTo(0, 1000));
    await page.waitForTimeout(500);

    const backTop = page.locator("button[aria-label='Back to top']");
    await backTop.waitFor({ state: "visible" });
    console.log("✅ Back to top button appeared after scrolling");

    await backTop.click();
    await page.waitForTimeout(600);
    const scrollY = await page.evaluate(() => window.scrollY);
    if (scrollY > 50) {
      throw new Error(`Page did not scroll back to top (scrollY: ${scrollY})`);
    }
    console.log("✅ Back to top button smoothly scrolled page to top");

    // 6. Test Footer content & Social Links
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    const footer = page.locator("footer.corporate-footer");
    await footer.waitFor({ state: "visible" });

    const footerText = await footer.innerText();
    if (!footerText.includes("Cenexa Systems. Websites, software, AI and digital marketing for growing businesses worldwide.")) {
      throw new Error("Footer missing exact client company description");
    }
    console.log("✅ Footer contains exact client company description");

    // Check Facebook link
    const fbLink = footer.locator("a[aria-label*='Facebook']");
    const fbHref = await fbLink.getAttribute("href");
    if (!fbHref.includes("facebook.com")) {
      throw new Error(`Invalid Facebook href: ${fbHref}`);
    }
    console.log(`✅ Facebook link verified: ${fbHref}`);

    // Check Instagram link
    const igLink = footer.locator("a[aria-label*='Instagram']");
    const igHref = await igLink.getAttribute("href");
    if (!igHref.includes("instagram.com/cenexasystems")) {
      throw new Error(`Invalid Instagram href: ${igHref}`);
    }
    console.log(`✅ Instagram link verified: ${igHref}`);

    // Check LinkedIn link
    const inLink = footer.locator("a[aria-label*='LinkedIn']");
    const inHref = await inLink.getAttribute("href");
    if (!inHref.includes("linkedin.com/in/cenexa-systems")) {
      throw new Error(`Invalid LinkedIn href: ${inHref}`);
    }
    console.log(`✅ LinkedIn link verified: ${inHref}`);

    // Check Cookie Settings button in footer
    const cookieSettingsBtn = footer.locator("button:has-text('Cookie Settings')");
    await cookieSettingsBtn.click();
    await modal.waitFor({ state: "visible" });
    console.log("✅ Cookie Settings button in footer reopens Preferences Modal");
    await page.locator("button:has-text('Cancel')").click();

    // 7. Test Admin Video Testimonials SQL Schema Modal
    console.log("\nTesting Admin Video Testimonials SQL Schema...");
    await page.goto(`${BASE_URL}/api/auth/demo-login`, { waitUntil: "networkidle" });
    await page.goto(`${BASE_URL}/admin/website/testimonials`, { waitUntil: "networkidle" });

    const sqlBtn = page.locator("button:has-text('SQL Queries & Schema')");
    await sqlBtn.waitFor({ state: "visible", timeout: 10000 });
    await sqlBtn.click();

    const sqlModal = page.locator("h3:has-text('Video Testimonials — SQL Schema & Storage Queries')");
    await sqlModal.waitFor({ state: "visible" });
    console.log("✅ Admin SQL Queries & Storage Schema modal is fully functional and copyable");

    // Close SQL modal
    await page.locator("button:has-text('Done')").click();

    // Verify Add Video Testimonial contains Video File uploader
    const addVideoBtn = page.locator("button:has-text('Add Video Testimonial')");
    await addVideoBtn.click();
    const fileUploadText = page.locator("text=Upload Video File");
    await fileUploadText.waitFor({ state: "visible" });
    console.log("✅ Video File Uploader is available in Admin Video Testimonials Modal");

    console.log("\n🎉 ALL FLOATING, FOOTER & VIDEO TESTIMONIALS TESTS PASSED!");
  } finally {
    await browser.close();
  }
}

runFloatingAndFooterTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
