const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const read = (path) => fs.readFileSync(path, "utf8");

test("active worker portal excludes deprecated Leads and Meetings permissions", () => {
  const auth = read("src/lib/auth/worker-auth.ts");
  const portal = read("src/app/worker/page.tsx");
  const accounts = read("src/components/admin/workers/worker-accounts-panel.tsx");
  assert.match(auth, /canViewLeads:\s*false/);
  assert.match(auth, /canViewMeetings:\s*false/);
  assert.doesNotMatch(auth, /\.from\("leads"\)/);
  assert.doesNotMatch(auth, /\.from\("calendar_events"\)/);
  assert.doesNotMatch(portal, /Assigned Leads|Meetings &amp; Shoots/);
  assert.match(accounts, /\["canViewProjects", "canViewOwnCompensation"\] as const/);
  assert.doesNotMatch(accounts, /k\.replace\("canView"/);
  assert.match(accounts, /href="\/worker"[^>]*>[\s\S]*?Open Worker Portal/);
});

test("public hamburger exposes the existing worker login route", () => {
  const header = read("src/components/cenexa-header.tsx");
  assert.match(header, /label:\s*"Worker Login",\s*href:\s*"\/worker\/login"/);
});

test("Customer Ownership links to the existing customer-specific financial workspace", () => {
  const ownership = read("src/app/admin/management/ownership/page.tsx");
  assert.match(ownership, /href=\{`\/admin\/customers\/\$\{selected\.id\}`\}/);
  assert.match(ownership, /View customer financials/);
});
