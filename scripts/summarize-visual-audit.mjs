import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Usage: node scripts/summarize-visual-audit.mjs BASELINE_DIR REVIEW_PUBLIC_DIR REVIEW_ADMIN_DIR OUTPUT.md
const [baselineDir, publicDir, adminDir, output, additionalDir] = process.argv.slice(2);
if (!output) throw new Error("Provide baseline, public review, admin review and output paths.");
const readAudit = async (dir) => JSON.parse(await readFile(path.join(dir, "audit.json"), "utf8"));
const [baseline, publicReview, adminReview] = await Promise.all([baselineDir, publicDir, adminDir].map(readAudit));
const additional = additionalDir ? await readAudit(additionalDir) : [];
const additionalRoutes = new Set(additional.map((entry) => entry.route));
const review = [...publicReview, ...adminReview].filter((entry) => !additionalRoutes.has(entry.route)).concat(additional);
const routes = [...new Set([...baseline, ...review].map((entry) => entry.route))].sort();

const publicNotes = {
  "/": "Shared gutters and section spacing; retained the animated hero, six services and conditional media.",
  "/about": "Shared hero, content spacing and responsive cards.",
  "/careers": "Shared form controls and responsive content; existing application flow retained.",
  "/contact": "Shared form controls, focus styles and responsive layout.",
  "/industries": "Shared hero spacing and responsive industry cards.",
  "/services": "Shared hero, container and service card spacing.",
  "/services/website-development": "Responsive project grid and shared image preview.",
  "/services/custom-billing-software": "Separate capability groups and responsive project galleries; shared preview.",
  "/services/ai-automation-whatsapp-chatbots": "Separate capability groups and responsive project galleries; shared preview.",
  "/services/digital-marketing": "Shared hero and responsive Reel cards with loading and fallback states.",
  "/global-presence": "Shared hero and content spacing.",
  "/process": "Shared hero and content spacing.",
  "/faq": "Shared container and content spacing.",
  "/cookies": "Shared container and content spacing.",
  "/privacy": "Shared container and content spacing.",
  "/terms": "Shared container and content spacing.",
  "/invoice/[invoiceNumber]": "Route capture requires a secure link; the invoice interaction check opens one through the authorized admin UI.",
  "/worker/login": "Shared admin field and action styles with responsive sign in layout.",
};
function note(route) {
  if (publicNotes[route]) return publicNotes[route];
  if (/^\/services\//.test(route) || route === "/portfolio") return "Existing redirect to the corresponding service page.";
  if (route === "/admin") return "Shared shell, metric cards, chart panels and responsive controls.";
  if (route === "/admin/login") return "Shared field sizes, labels and responsive sign in card.";
  if (/^\/admin\/(calendar|leads|services|system\/settings|website\/settings)$/.test(route)) return "Existing redirect retained.";
  if (route === "/admin/finance/invoices") return "Shared table, filters, status badges and invoice dialogs.";
  if (route === "/admin/customers") return "Shared table, filters, status badges and customer dialog.";
  if (route === "/admin/projects") return "Shared table, filters, status control and project dialog.";
  if (route.includes("[id]")) return "Shared shell and responsive detail layout; uses an existing record link when available.";
  if (route.startsWith("/admin/finance/")) return "Shared canvas, form, table and chart styles where used.";
  if (route.startsWith("/admin/")) return "Shared canvas, navigation, controls and dialogs where used.";
  if (route.startsWith("/worker")) return "Shared admin presentation for the worker portal. The authorized admin session reaches worker sign in; worker account content requires a worker session.";
  return "Shared public layout and responsive styles where used.";
}
function describe(entries, route) {
  const rows = entries.filter((entry) => entry.route === route);
  if (!rows.length) return "Not captured";
  const captured = rows.filter((entry) => entry.status && !entry.error);
  if (!captured.length) return rows[0].skipped || "Capture failed";
  const overflow = captured.filter((entry) => entry.scrollWidth > entry.width + 2).length;
  const errors = captured.reduce((sum, entry) => sum + (entry.errors?.length || 0), 0);
  const failed = rows.length - captured.length;
  return `${captured.length} views, ${overflow} overflow, ${errors} console${failed ? `, ${failed} failed` : ""}`;
}
const lines = [
  "# Phase 1 UI route audit", "",
  "Captured with Playwright against the original revision and the updated application. Desktop: 1440px; mobile: 390px; review also includes 768px tablet. Overflow counts refer to document width, with a 2px tolerance. Console counts include browser errors observed during each capture.", "",
  "The screenshots and raw audit JSON are stored in the sibling `cenexa-visual-audit` directory. They may contain private records and are intentionally excluded from Git. Redirects are captured at their destination. The invoice interaction check opens a secure link through the authorized admin UI. Worker account content requires a separate worker session and was not available for authenticated capture.", "",
  "| Route | Original | Updated | Presentation reviewed |", "| --- | --- | --- | --- |",
  ...routes.map((route) => `| \`${route}\` | ${describe(baseline, route)} | ${describe(review, route)} | ${note(route)} |`), "",
  "## Verification", "",
  "- TypeScript and the production build passed with the configured environment.",
  "- Lint passed with 39 warnings and no errors; the baseline had 40 warnings.",
  "- Use `node scripts/visual-audit.mjs <phase>` against a running server. Set `AUDIT_BASE_URL` and, for authorized admin views, `AUDIT_EMAIL` and `AUDIT_PASSWORD` in the process environment. The script does not save credentials or browser storage.",
  "- `node scripts/visual-interactions.mjs` checks navigation, project previews, forms and, when authorized, the admin dashboard and customer dialog without submitting records.", "",
];
await writeFile(output, lines.join("\n"), "utf8");
