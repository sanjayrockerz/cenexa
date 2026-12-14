const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { unzipSync, strFromU8 } = require("fflate");

require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { buildXlsx, downloadReport } = require(path.resolve("src/lib/admin-controls/report-export.ts"));
const { buildCsv } = require(path.resolve("src/lib/admin-controls/csv.ts"));

test("Excel is a real workbook with numeric values and untrusted strings as text", async () => {
  const archive = unzipSync(await buildXlsx([["Name", "Amount", "Note"], ["A & <B>", -25000, '=HYPERLINK("bad")'], ["தமிழ்", 10.5, null]]));
  assert.ok(archive["[Content_Types].xml"]);
  assert.ok(archive["xl/workbook.xml"]);
  const sheet = strFromU8(archive["xl/worksheets/sheet1.xml"]);
  assert.match(sheet, /<c r="B2"><v>-25000<\/v><\/c>/);
  assert.match(sheet, /<c r="C2" t="inlineStr">/);
  assert.doesNotMatch(sheet, /<f>/);
  assert.match(sheet, /A &amp; &lt;B&gt;/);
  assert.match(sheet, /தமிழ்/);
  assert.match(sheet, /state="frozen"/);
});

test("CSV neutralizes formula strings but preserves signed numeric values", () => {
  assert.match(buildCsv([["=1+1", -25000, "-2+3"]]), /^"'=1\+1","-25000","'-2\+3"$/);
});

test("Excel does not silently truncate high-precision values", async () => {
  const archive = unzipSync(await buildXlsx([["Amount"], [1234567890123456]]));
  const sheet = strFromU8(archive["xl/worksheets/sheet1.xml"]);
  assert.match(sheet, /<c r="A2" t="inlineStr">/);
  await assert.rejects(() => buildXlsx([[Number.MAX_SAFE_INTEGER + 1]]), /represented safely/);
});

test("download selects the correct file type and extension", async () => {
  const originalWindow = global.window, originalDocument = global.document, originalURL = global.URL;
  const seen = [];
  global.window = { setTimeout: (fn) => { fn(); return 0; } };
  global.document = { createElement: () => ({ click() { seen.push(this.download); } }) };
  global.URL = { createObjectURL: (blob) => { seen.push(blob.type); return "blob:test"; }, revokeObjectURL() {} };
  try {
    await downloadReport("report.csv", [["Name"], ["Cenexa"]], "xlsx");
    await downloadReport("report.xlsx", [["Name"], ["Cenexa"]], "csv");
    assert.deepEqual(seen, ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "report.xlsx", "text/csv;charset=utf-8", "report.csv"]);
  } finally { global.window = originalWindow; global.document = originalDocument; global.URL = originalURL; }
});
