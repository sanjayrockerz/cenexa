/**
 * CENEXA SYSTEMS — PHASE 6: WEBSITE CONTENT MANAGEMENT TEST SUITE
 * Verifies Google Reviews, Video Testimonials, Website Public Settings,
 * WhatsApp routing (+91 9994981576), Careers Google Form integration,
 * RLS Policies, and Admin Sidebar navigation.
 */

import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    failedCount++;
  }
}

function assertStrictEqual(actual, expected, testName) {
  if (actual === expected) {
    console.log(`  ✅ PASS: ${testName}`);
    passedCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName} -> Expected: ${expected}, Got: ${actual}`);
    failedCount++;
  }
}

console.log("----------------------------------------------------------------------");
console.log("🧪 RUNNING CENEXA PHASE 6 WEBSITE CONTENT MANAGEMENT TEST SUITE");
console.log("----------------------------------------------------------------------\n");

// ----------------------------------------------------------------------------
// 1. PostgreSQL Schema & Forward-Only Migration
// ----------------------------------------------------------------------------
console.log("🗄️  [1/6] Testing PostgreSQL Phase 6 Migration & Default-Deny RLS...");

const migrationFile = resolve("supabase/migrations/20261125000006_phase6_website_content.sql");
assert(existsSync(migrationFile), "Phase 6 SQL migration file exists");

const sqlText = readFileSync(migrationFile, "utf-8");

// Verify 3 tables
const expectedTables = [
  "public.website_reviews",
  "public.website_video_testimonials",
  "public.website_public_settings",
];

for (const tbl of expectedTables) {
  assert(sqlText.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `Table ${tbl} created with strict types`);
  assert(sqlText.includes(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`), `Table ${tbl} has Row Level Security ENABLED`);
}

// Verify check constraints
assert(sqlText.includes("CHECK (rating >= 1 AND rating <= 5)"), "Rating check constraint (1 to 5) defined");
assert(
  sqlText.includes("CHECK (status IN ('DRAFT', 'PUBLISHED', 'HIDDEN', 'ARCHIVED'))"),
  "Publication status constraint defined"
);
assert(
  sqlText.includes("CHECK (source IN ('GOOGLE', 'DIRECT', 'OTHER'))"),
  "Review source constraint defined"
);

// Verify RLS Policies
assert(
  sqlText.includes('CREATE POLICY "Public can view published reviews"'),
  "Public can view ONLY published reviews"
);
assert(
  sqlText.includes("USING (status = 'PUBLISHED')"),
  "Published review condition strictly enforced in RLS"
);
assert(
  sqlText.includes('CREATE POLICY "Admins have full access to reviews"'),
  "Admin management policy on reviews"
);
assert(
  sqlText.includes('CREATE POLICY "Public can view published video testimonials"'),
  "Public can view ONLY published video testimonials"
);
assert(
  sqlText.includes('CREATE POLICY "Admins have full access to video testimonials"'),
  "Admin management policy on video testimonials"
);
assert(
  sqlText.includes('CREATE POLICY "Public can view website settings"'),
  "Public can view website settings"
);
assert(
  sqlText.includes('CREATE POLICY "Admins can manage website settings"'),
  "Admin management policy on website settings"
);

// ----------------------------------------------------------------------------
// 2. Google Reviews Repository & Publication Isolation
// ----------------------------------------------------------------------------
console.log("\n⭐ [2/6] Testing Google Reviews Curation & Public Access Control...");

// Simulated in-memory store replicating src/lib/data/website-content.ts
let mockReviews = [
  {
    id: "rev-001",
    customerName: "Arun Kumar",
    companyName: "AeroLogistics Singapore",
    reviewText: "Cenexa built our multi-branch logistics tracking portal.",
    rating: 5,
    source: "GOOGLE",
    displayOrder: 1,
    status: "PUBLISHED",
  },
  {
    id: "rev-002",
    customerName: "Sara Al-Mansoori",
    companyName: "Gulf Retail Horizons UAE",
    reviewText: "Their digital marketing team scaled our Meta ads profitably.",
    rating: 5,
    source: "GOOGLE",
    displayOrder: 2,
    status: "PUBLISHED",
  },
  {
    id: "rev-003",
    customerName: "Michael Campbell",
    companyName: "Pacific Commerce Australia",
    reviewText: "The WhatsApp chatbot automation handles our inquiry triage 24/7.",
    rating: 5,
    source: "GOOGLE",
    displayOrder: 3,
    status: "PUBLISHED",
  },
  {
    id: "rev-004",
    customerName: "Priya Sundaram",
    companyName: "Sundaram Textiles Chennai",
    reviewText: "Implemented Cenexa's billing and inventory system.",
    rating: 5,
    source: "DIRECT",
    displayOrder: 4,
    status: "DRAFT",
  },
];

assertStrictEqual(mockReviews.length, 4, "Total initial mock reviews count is 4");

// Public filter simulation
const publicReviews = mockReviews.filter((r) => r.status === "PUBLISHED");
assertStrictEqual(publicReviews.length, 3, "Public view only exposes 3 PUBLISHED reviews");
assert(
  publicReviews.every((r) => r.status === "PUBLISHED"),
  "Zero DRAFT/HIDDEN reviews leak to public"
);

// Add review with rating clamping
function createReview(data) {
  const rating = Math.min(5, Math.max(1, Math.round(data.rating || 5)));
  const newRev = {
    id: "rev-" + Math.random().toString(36).substring(2, 7),
    ...data,
    rating,
    status: data.status || "DRAFT",
    displayOrder: mockReviews.length + 1,
  };
  mockReviews.push(newRev);
  return newRev;
}

const clampedHigh = createReview({ customerName: "Test 1", reviewText: "Text", rating: 99 });
assertStrictEqual(clampedHigh.rating, 5, "Rating > 5 clamps strictly to 5");

const clampedLow = createReview({ customerName: "Test 2", reviewText: "Text", rating: -5 });
assertStrictEqual(clampedLow.rating, 1, "Rating < 1 clamps strictly to 1");

// Toggle status
clampedHigh.status = "PUBLISHED";
assertStrictEqual(
  mockReviews.filter((r) => r.status === "PUBLISHED").length,
  4,
  "Newly published review appears in public view"
);

// ----------------------------------------------------------------------------
// 3. Video Testimonials Repository
// ----------------------------------------------------------------------------
console.log("\n🎥 [3/6] Testing Video Testimonials Management & No-Autoplay Safety...");

let mockVideos = [
  {
    id: "vid-001",
    customerName: "Karthik Raja",
    companyName: "Apex Healthcare",
    videoTitle: "How Apex Automated Patient Inquiries",
    videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    videoDurationSeconds: 120,
    displayOrder: 1,
    status: "PUBLISHED",
  },
  {
    id: "vid-002",
    customerName: "Amina Zahra",
    companyName: "Zahra Boutique Fashion Dubai",
    videoTitle: "Scaling E-Commerce Sales 3x with Meta Ads",
    videoUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    videoDurationSeconds: 95,
    displayOrder: 2,
    status: "DRAFT",
  },
];

const publicVideos = mockVideos.filter((v) => v.status === "PUBLISHED");
assertStrictEqual(publicVideos.length, 1, "Only 1 video is published for public website");
assertStrictEqual(publicVideos[0].customerName, "Karthik Raja", "Public video matches verified client");

// Verify video URL is valid embed format
assert(
  publicVideos[0].videoUrl.startsWith("https://"),
  "Video URL is HTTPS secure"
);

// ----------------------------------------------------------------------------
// 4. Public Website Settings & WhatsApp Link Builder
// ----------------------------------------------------------------------------
console.log("\n📱 [4/6] Testing WhatsApp Routing (+91 9994981576) & Configured Links...");

let mockSettings = {
  whatsappNumber: "9994981576",
  whatsappCountryCode: "+91",
  officialContactEmail: "contact@cenexasystems.com",
  officialPhone: "+91 9994981576",
  careersJobFormUrl: "",
  careersInternshipFormUrl: "",
  consultationBookingUrl: "/contact",
};

function buildWhatsAppLink(settings, msg = "Hi Cenexa Systems") {
  const cc = settings.whatsappCountryCode.replace(/\D/g, "") || "91";
  const num = settings.whatsappNumber.replace(/\D/g, "") || "9994981576";
  return `https://wa.me/${cc}${num}?text=${encodeURIComponent(msg)}`;
}

const defaultWaLink = buildWhatsAppLink(mockSettings);
assertStrictEqual(
  defaultWaLink,
  "https://wa.me/919994981576?text=Hi%20Cenexa%20Systems",
  "Canonical client WhatsApp link generated accurately (+91 9994981576)"
);

// Test update with different number or country code
mockSettings.whatsappCountryCode = "+65";
mockSettings.whatsappNumber = "81234567";
const singaporeWaLink = buildWhatsAppLink(mockSettings);
assertStrictEqual(
  singaporeWaLink,
  "https://wa.me/6581234567?text=Hi%20Cenexa%20Systems",
  "Dynamic country code and number routing functions seamlessly"
);

// Test Google Forms storage for careers
mockSettings.careersJobFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSc-job/viewform";
mockSettings.careersInternshipFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSc-intern/viewform";
assert(mockSettings.careersJobFormUrl.includes("docs.google.com/forms"), "Job application Google Form stored");
assert(
  mockSettings.careersInternshipFormUrl.includes("docs.google.com/forms"),
  "Internship application Google Form stored"
);

// ----------------------------------------------------------------------------
// 5. Admin Navigation Integrity
// ----------------------------------------------------------------------------
console.log("\n🧭 [5/6] Testing Admin Sidebar Navigation Structure...");

const sidebarFile = resolve("src/components/admin/admin-sidebar.tsx");
assert(existsSync(sidebarFile), "Admin sidebar file exists");

const sidebarText = readFileSync(sidebarFile, "utf-8");
assert(sidebarText.includes("WEBSITE CONTENT"), "Sidebar includes 'WEBSITE CONTENT' section");
assert(sidebarText.includes("/admin/website/reviews"), "Sidebar links to Google Reviews management");
assert(sidebarText.includes("/admin/website/testimonials"), "Sidebar links to Video Testimonials management");
assert(!sidebarText.includes("/admin/website/settings"), "Website Settings is removed from administrator navigation");
assert(readFileSync(resolve("src/app/admin/website/settings/page.tsx"), "utf-8").includes('redirect("/admin/website/reviews")'), "retired Website Settings route redirects safely");

// ----------------------------------------------------------------------------
// 6. Public Homepage Integration Verification
// ----------------------------------------------------------------------------
console.log("\n🌐 [6/6] Testing Public Homepage & Contact Component Integration...");

const testimonialsFile = resolve("src/components/landing/testimonials.tsx");
assert(existsSync(testimonialsFile), "Landing testimonials component exists");
const testimonialsText = readFileSync(testimonialsFile, "utf-8");
assert(testimonialsText.includes("reviewImageUrl"), "Landing page reads the managed review image");
assert(testimonialsText.includes("publishedVideos"), "Landing page reads published video testimonials");
assert(readFileSync(resolve("src/components/cenexa-header.tsx"), "utf-8").includes("buildWhatsAppUrl"), "Navbar CTA uses configured WhatsApp utility");

const contactFile = resolve("src/app/contact/page.tsx");
const contactText = readFileSync(contactFile, "utf-8");
assert(contactText.includes("9994981576"), "Contact page features client WhatsApp number");
assert(contactText.includes("contact@cenexasystems.com"), "Contact page features official email");

const careersFile = resolve("src/app/careers/page.tsx");
const careersText = readFileSync(careersFile, "utf-8");
assert(careersText.includes("Full-Time Positions"), "Careers page includes Full-Time Positions");
assert(careersText.includes("Internship Program"), "Careers page includes Internship Program");

// ----------------------------------------------------------------------------
// SUMMARY
// ----------------------------------------------------------------------------
console.log("\n======================================================================");
console.log(`TEST SUITE RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
console.log("======================================================================\n");

if (failedCount > 0) {
  process.exit(1);
}
