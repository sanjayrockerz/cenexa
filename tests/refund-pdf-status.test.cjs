const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

test('refund PDF endpoint authorizes and refuses cancelled vouchers', async () => {
  let allowed = false;
  let status = 'CANCELLED';
  let renders = 0;
  let lookups = 0;
  class Response {
    constructor(body, options = {}) { this.body = body; this.status = options.status || 200; }
    static json(body, options) { return new Response(body, options); }
  }
  const client = { from(table) {
    lookups += 1;
    const value = table === 'refunds' ? { id:'refund', status, refund_number:'REF-1', refund_type:'INVOICE_REFUND', refund_mode:'CASH', refund_amount_paise:100, reason:'test', processed_at:'2026-12-13', customer_id:'customer' } : {};
    return { select() { return this; }, eq() { return this; }, limit() { return this; }, maybeSingle: async () => ({ data: value }) };
  } };
  const originalLoad = Module._load;
  const file = path.resolve('src/app/api/admin/refunds/[id]/pdf/route.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = new Module(file, module); compiled.filename = file; compiled.paths = Module._nodeModulePaths(path.dirname(file));
  try {
    Module._load = function(request, ...rest) {
      if (request === 'next/server') return { NextResponse: Response };
      if (request === '@/lib/auth/verify-admin-api') return { verifyAdminApiRequest: async () => ({ authorized: allowed }) };
      if (request === '@/lib/supabase/admin') return { createAdminClient: () => client };
      if (request === '@/lib/company-contact') return { COMPANY_PUBLIC_EMAIL: 'cenexasystems@gmail.com' };
      if (request === '@/lib/pdf/credit-note-pdf') return { generateCreditNotePdf: async () => { renders += 1; return new Uint8Array([1]); } };
      return originalLoad.call(this, request, ...rest);
    };
    compiled._compile(code, file);
    const call = () => compiled.exports.GET({}, { params: Promise.resolve({ id:'refund' }) });
    assert.equal((await call()).status, 401);
    assert.equal(lookups, 0);
    allowed = true;
    assert.equal((await call()).status, 409);
    assert.equal(renders, 0);
    status = 'PROCESSED';
    assert.equal((await call()).status, 200);
    assert.equal(renders, 1);
  } finally { Module._load = originalLoad; }
});
