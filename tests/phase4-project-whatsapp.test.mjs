import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
require.extensions[".ts"] = (mod, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  mod._compile(js, filename);
};

const whatsapp = require(path.resolve("src/lib/whatsapp.ts"));
assert.equal(whatsapp.DEFAULT_WHATSAPP_NUMBER, "919994981576");
assert.equal(whatsapp.normalizeWhatsAppNumber("+91 99949 81576"), "919994981576");
assert.equal(whatsapp.normalizeWhatsAppNumber("09994981576"), "919994981576");
assert.equal(whatsapp.normalizeWhatsAppNumber("bad"), null);

const message = whatsapp.buildProjectEnquiryWhatsAppMessage({
  name: "Arun & Co.",
  company: "",
  phone: "+91 98765 43210",
  email: "arun+web@example.com",
  service: "Website Development",
  location: "தமிழ்நாடு",
  requirements: "Need 50% launch. Details: https://example.com/?a=1&b=2\nSecond line 🙂",
});
const url = whatsapp.createWhatsAppUrl(whatsapp.DEFAULT_WHATSAPP_NUMBER, message);
assert.ok(url);
assert.equal(new URL(url).searchParams.get("text"), message);
assert.match(message, /\u{1F680}/u);
assert.match(message, /தமிழ்நாடு/);
assert.match(message, /50% launch/);
assert.doesNotMatch(message, /Company:/);
assert.doesNotMatch(message, /Budget/i);
assert.equal(whatsapp.createWhatsAppUrl("bad", message), null);
assert.equal(whatsapp.createWhatsAppUrl(whatsapp.DEFAULT_WHATSAPP_NUMBER, "  "), null);

const consultation = fs.readFileSync("src/components/consultation-form.tsx", "utf8");
assert.match(consultation, /Continue on WhatsApp/);
assert.doesNotMatch(consultation, /fetch\(["']\/api\/inquiries/);
assert.doesNotMatch(consultation, /budget/i);
const oldInquiryApi = fs.readFileSync("src/app/api/inquiries/route.ts", "utf8");
assert.match(oldInquiryApi, /status: 410/);
assert.doesNotMatch(oldInquiryApi, /createInquiry/);
assert.match(fs.readFileSync("src/app/admin/inquiries/page.tsx", "utf8"), /redirect\("\/admin\/projects"\)/);

const projects = fs.readFileSync("src/app/admin/projects/page.tsx", "utf8");
assert.doesNotMatch(projects, /KANBAN|Kanban|LayoutGrid/);
assert.match(projects, /ProjectAgreementField/);
assert.match(projects, /min=\{startDate \|\| undefined\}/);
assert.match(fs.readFileSync("src/app/api/admin/projects/[id]/agreement/route.ts", "utf8"), /verifyAdminApiRequest/);
assert.match(fs.readFileSync("src/app/api/admin/projects/[id]/agreement/route.ts", "utf8"), /createSignedUrl/);
assert.match(fs.readFileSync("src/app/api/public/internships/route.ts", "utf8"), /create/i);

console.log("PASS: WhatsApp UTF-8 routing and project/inquiry retirement contracts.");
