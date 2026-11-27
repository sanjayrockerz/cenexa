import { chromium } from "playwright";

async function testReviewSubmission() {
  const targetUrl = process.env.TEST_URL || "http://localhost:3000";
  console.log(`🧪 Testing Google Review submission and database persistence on ${targetUrl}...`);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  try {
    // 1. Visit homepage
    await page.goto(targetUrl, { waitUntil: "networkidle" });

    // 2. Locate Google Reviews section
    const reviewsSection = page.locator("#reviews");
    await reviewsSection.scrollIntoViewIfNeeded();

    // Count initial reviews
    const initialCards = await page.locator(".cx-review-card").count();
    console.log(`Initial review cards displayed: ${initialCards}`);

    // 3. Click "Write a Google Review"
    const writeBtn = page.locator("#write-review-button");
    await writeBtn.click();

    // 4. Verify form is visible
    const nameInput = page.locator("#review-name");
    await nameInput.waitFor({ state: "visible" });

    // 5. Fill form
    await nameInput.fill("Vikramaditya Singhania");
    await page.locator("#review-company").fill("CEO, Singhania Logistics Singapore");
    await page.locator("#review-text").fill(
      "Outstanding engineering and execution! Cenexa built our entire custom transport ERP with real-time tracking in record time. Truly exceptional partner."
    );

    // Rate 5 stars
    const star5 = page.locator('button[aria-label="Rate 5 stars"]');
    await star5.click();

    // 6. Submit review
    const submitBtn = page.locator("#submit-review-btn");
    await submitBtn.click();

    // 7. Verify success message
    const successMsg = page.locator("text=Thank you for your Google Review!");
    await successMsg.waitFor({ state: "visible", timeout: 10000 });
    console.log("✅ Success message displayed after review submission");

    // Close form
    const doneBtn = page.locator("text=Done");
    await doneBtn.click();

    // 8. Verify the new review appears in the grid
    await page.waitForTimeout(1000);
    const newCards = await page.locator(".cx-review-card").count();
    console.log(`Updated review cards displayed: ${newCards}`);

    if (newCards <= initialCards) {
      throw new Error(`Review cards did not increase (was ${initialCards}, now ${newCards})`);
    }

    const firstCardText = await page.locator(".cx-review-card").first().innerText();
    if (!firstCardText.includes("Vikramaditya Singhania")) {
      throw new Error(`First review card does not contain customer name: ${firstCardText}`);
    }
    console.log("✅ New review is prominently displayed in the Google Reviews grid!");

    // 9. Verify /api/reviews returns it
    const apiRes = await page.request.get(`${targetUrl}/api/reviews`);
    const apiJson = await apiRes.json();
    const foundInApi = apiJson.reviews?.some(
      (r) => r.customerName === "Vikramaditya Singhania"
    );

    if (!foundInApi) {
      throw new Error("Review not found in /api/reviews database response");
    }
    console.log("✅ Review confirmed stored in database API response (/api/reviews)");

    console.log("\n🎉 ALL GOOGLE REVIEW SYSTEM TESTS PASSED!");
  } finally {
    await browser.close();
  }
}

testReviewSubmission().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
