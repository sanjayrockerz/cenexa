# Billing and Data Architecture Audit

## Current layers

### Intended layer

Supabase migrations define tables for admin profiles, master data, invoices, payments, advances, EMI, refunds, expenses, leads, inquiries, referrals, client spend and website content.

### Actual runtime layer

Most pages call client-imported TypeScript repositories:

- [`src/lib/data/db.ts`](../../src/lib/data/db.ts) — fixture seed plus JSON file cache.
- [`src/lib/data/customers.ts`](../../src/lib/data/customers.ts)
- [`src/lib/data/workers.ts`](../../src/lib/data/workers.ts)
- [`src/lib/data/services.ts`](../../src/lib/data/services.ts)
- [`src/lib/data/projects.ts`](../../src/lib/data/projects.ts)
- [`src/lib/data/invoices.ts`](../../src/lib/data/invoices.ts)
- [`src/lib/data/payments.ts`](../../src/lib/data/payments.ts)
- [`src/lib/data/advances.ts`](../../src/lib/data/advances.ts)
- [`src/lib/data/credit-emi.ts`](../../src/lib/data/credit-emi.ts)
- [`src/lib/data/refunds.ts`](../../src/lib/data/refunds.ts)

Several modules are explicitly in-memory:

- Leads.
- Inquiries.
- Calendar.
- Referrals.
- Client spend.
- EMI.
- Refunds.
- Website content.

## Invoice lifecycle defects

In [`src/lib/data/invoices.ts:228-249`](../../src/lib/data/invoices.ts:228), any non-credit, non-split payment mode sets the invoice as paid and sets `paidPaise = totalPaise`. No payment entity is created.

Invoice code generation at [`invoices.ts:253-254`](../../src/lib/data/invoices.ts:253) increments an in-memory/JSON counter. It is not a database sequence or locked transaction.

Invoice records do not preserve the required immutable snapshots for:

- Customer legal identity/address.
- Company legal identity.
- Tax treatment.
- Payment instructions.
- Terms.
- Project/agreement reference.
- Custom fields.

## Payment lifecycle defects

[`src/lib/data/payments.ts:34-92`](../../src/lib/data/payments.ts:34) creates a payment and optionally increments an invoice balance. It does not:

- Verify invoice/customer match.
- Prevent overpayment.
- Prevent duplicate submission.
- Require an idempotency key.
- Lock the invoice row.
- Allocate against advances or EMI schedules.
- Create reversal/refund records.
- Preserve a complete immutable actor trace.

## Migration integrity defects

### Role enum mismatch

Initial schema defines:

```sql
('SUPER_ADMIN', 'FINANCE_ADMIN', 'OPS_ADMIN')
```

Phase 4 and Phase 5 policies reference `OPERATIONS_ADMIN` instead. See:

- [`supabase/migrations/20261125000001_initial_admin_schema.sql`](../../supabase/migrations/20261125000001_initial_admin_schema.sql)
- [`supabase/migrations/20261125000004_phase4_billing_and_finance.sql`](../../supabase/migrations/20261125000004_phase4_billing_and_finance.sql)
- [`supabase/migrations/20261125000005_phase5_operations_and_growth.sql`](../../supabase/migrations/20261125000005_phase5_operations_and_growth.sql)

### Profile-column mismatch

Phase 6 policies reference `admin_profiles.user_id` and `admin_profiles.status`; the actual admin profile table uses `id` and `is_active`.

See [`supabase/migrations/20261125000006_phase6_website_content.sql:144-212`](../../supabase/migrations/20261125000006_phase6_website_content.sql:144).

### Duplicate testimonial models

`website_video_testimonials` and `video_testimonials` are separate tables. The later migration grants any authenticated user full access and makes the storage bucket public:

[`supabase/migrations/20261127_video_testimonials.sql`](../../supabase/migrations/20261127_video_testimonials.sql)

## Target architecture constraints for remediation

The remediation should not rebuild working UI unnecessarily. It should introduce a server-side application boundary:

```text
Browser UI
  -> authenticated server action/API
  -> authorization + validation
  -> transactional repository/service
  -> Supabase tables/RPCs
  -> immutable ledger/audit events
```

Required architectural separations:

- Customer master versus customer ownership history.
- Service catalogue versus customer agreement/subscription.
- Project lifecycle versus billing lifecycle.
- Invoice document versus payment ledger.
- Advance receipt versus advance allocation.
- EMI schedule versus invoice/payment transactions.
- Expense recognition versus worker payout.
- Referral eligibility versus payout settlement.
- Client-funded spend versus agency expense.

