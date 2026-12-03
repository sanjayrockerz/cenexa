# Business Lifecycle Audit

## Current operating path

The implemented browser path is effectively:

```text
Client admin page
  -> directly imported client data module
  -> module memory / fixture arrays
  -> sometimes JSON file when executed server-side
  -> Supabase migrations exist, but are not the runtime source of truth
```

This is not a safe multi-user agency operating model.

## Customer onboarding and ownership

### What exists

- Customer list, create, edit, archive and restore UI.
- Basic duplicate precheck.
- Lead and inquiry conversion handlers.
- Customer detail page with a subset of related records.

### Defects

- Required onboarding fields are absent: country, acquisition source, referral partner, onboarded-by, account manager, custom fields and history.
- Customer code generation uses `db.meta.customerSeq++`, not a transactional sequence.
- Duplicate checks are race-prone and do not cover phone numbers.
- Lead conversion uses fixture arrays and can be repeated.
- Missing lead email generates `@example.com` data.
- Inquiry conversion does not reliably mark the inquiry as converted.
- No distinct ownership responsibilities or reassignment history exist.

### Classification

**PARTIALLY FUNCTIONAL**, with conversion and persistence behavior **DEMO ONLY**.

## Worker lifecycle

### What exists

- Worker CRUD screen.
- Designation, division, joining date and compensation fields.
- Activation/deactivation state.
- Local MFA dialog around sensitive compensation fields.

### Defects

- No worker account/access lifecycle.
- No worker payment history.
- No durable assignment history.
- No payroll liability/payment ledger.
- No consistent server-side active-worker restriction.
- Worker code generation is not atomic.

### Classification

**PARTIALLY FUNCTIONAL** for basic master-data editing; **MISSING** for operational worker management.

## Project lifecycle

### What exists

- Customer selection.
- Project code/name/division.
- Service snapshots with rates and timelines.
- Embedded worker assignments.
- Status and milestone fields.

### Defects

- No distinct project manager.
- No responsibility types or assignment history.
- No transactional aggregate creation.
- Service and worker references are not comprehensively validated.
- Project page exposes only limited status operations.
- No project/agreement/invoice relationship model.

### Classification

**PARTIALLY FUNCTIONAL**.

## Commercial and billing lifecycle

### One-time projects

Basic invoice creation and integer arithmetic exist. However, the invoice is not a reliable immutable commercial document because customer/company/tax/payment snapshots are incomplete and issue/payment state is conflated.

Classification: **PARTIALLY FUNCTIONAL / UNSAFE**.

### Recurring, SaaS and hybrid billing

No service agreement, subscription, renewal or durable billing schedule exists.

Classification: **MISSING**.

### Payments

Payment records and invoice balance updates exist, but the system does not enforce invoice/customer matching, idempotency, overpayment prevention, concurrency safety, reversal or refund allocation.

Classification: **PARTIALLY FUNCTIONAL / UNSAFE**.

### Advances, credit and EMI

Advance instalment UI exists. Credit is mostly a view over unpaid invoices. EMI is in memory and does not generate a complete invoice/payment lifecycle.

Classification: **PARTIALLY FUNCTIONAL** for advances; **DEMO ONLY** for EMI/refunds.

## Financial reporting

Dashboard and reports do not meet the requirement that every figure trace to actual records. Mock fixtures, hardcoded values and incomplete ledger calculations are visible in:

- [`src/app/admin/page.tsx`](../../src/app/admin/page.tsx)
- [`src/data/admin-mock-data.ts`](../../src/data/admin-mock-data.ts)
- [`src/app/admin/finance/reports/page.tsx`](../../src/app/admin/finance/reports/page.tsx)
- [`src/lib/data/dashboard-metrics.ts`](../../src/lib/data/dashboard-metrics.ts)

Important accounting distinctions are not reliably modeled:

- Contract value versus invoiced value.
- Invoiced value versus recognized revenue.
- Cash collection versus outstanding receivable.
- Advance versus final invoice settlement.
- Recurring revenue versus one-time project revenue.
- Worker liability versus expense payment.
- Client-funded spend versus agency expense.

Classification: **DEMO ONLY**.

## Security and data-integrity audit

### Confirmed high-risk areas

- Demo authentication in [`src/lib/auth/actions.ts`](../../src/lib/auth/actions.ts).
- Middleware role gap in [`src/middleware.ts`](../../src/middleware.ts).
- Broken MFA module in [`src/lib/auth/mfa.ts`](../../src/lib/auth/mfa.ts).
- Unauthenticated invoice PDF in [`src/app/api/admin/invoices/[id]/pdf/route.ts`](../../src/app/api/admin/invoices/[id]/pdf/route.ts).
- Unauthenticated inquiry GET in [`src/app/api/inquiries/route.ts`](../../src/app/api/inquiries/route.ts).
- Public testimonial bucket and broad authenticated policies in [`supabase/migrations/20261127_video_testimonials.sql`](../../supabase/migrations/20261127_video_testimonials.sql).
- Role mismatch in Phase 4/5 migrations.
- Wrong profile columns in Phase 6 policies.

## Client decisions required before implementation

The PDF explicitly leaves these decisions open and they must not be inferred:

- Advance revenue recognition.
- EMI revenue, charges and late fees.
- Refund approval and OTP policy.
- Worker incentive basis.
- Referral commission eligibility and reversal.
- Client ad-spend funding, margin and GST treatment.
- Invoice numbering policy.
- MFA delivery and verification window.

