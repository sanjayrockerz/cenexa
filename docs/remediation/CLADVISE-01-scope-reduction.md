# CLADVISE-01 scope reduction

## Removed administrator workflows

- Removed the standalone Commercial Agreements route and its navigation item. Removed its create, activate, amend, renew, cancel, and manual-run server actions.
- Removed the standalone Client Spend route and its navigation item. Removed client-fund create, rebill, reimbursement, and receipt-upload server actions.
- Removed Customer 360 buttons that created agreements, funds, or client expenditure; removed the optional agreement selector from advance and ordinary invoice forms.
- Removed low-client-fund notifications and changed retained service-renewal notices to open Customer 360 rather than the removed route.
- Removed client-held and recoverable-spend cards from finance summaries. The generic finance report retains a read-only historical client-funds reconciliation view.

## Preserved records and shared services

- No customer, agreement, invoice, payment, advance, reimbursement, receipt, or client-fund records were deleted or rewritten.
- Agreement tables, billing schedules, the scheduled billing runner, milestone occurrence generation, invoice occurrence linkage, historical agreement PDFs, and active schedule notifications remain for compatibility.
- Customer 360 retains read-only historical service-term/schedule details and the existing authenticated document retrieval endpoint.
- Customer 360 retains read-only legacy client-fund and reimbursement history, including private receipt retrieval. New client-fund writes and uploads are disabled.
- Direct invoices no longer load or require agreement records. Eligible existing scheduled charges are selected from the billing occurrence ledger and retain their occurrence linkage.
- Project detail now links directly to invoice creation with customer and project preselected. Customer 360 and Billing continue to create invoices directly.
- Service and invoice line items continue to support one-time, weekly, monthly, yearly, and mixed-frequency billing. Existing automatic schedules continue through the protected scheduler.

## Migration reconciliation

At the start of CLADVISE-01, remote migration history showed exactly these four pending files:

1. `20261207000009_advance_relationship_division_guard.sql`
2. `20261207000010_configurable_overdue_escalation.sql`
3. `20261207000011_idempotent_referral_payouts.sql`
4. `20261207000012_idempotent_referral_partner_creation.sql`

All four support retained advance, settings, or referral functionality. Migration 09 retains the nullable agreement foreign key solely for historical/internal compatibility; none of these migrations creates or writes business financial transactions. All four were applied in order. A second remote migration-list query showed all local versions applied, and a read-only SQL check confirmed the required columns, indexes, and payout function signature.

## Verification boundary

- Production build route output no longer includes the two standalone management pages; protected historical PDF/receipt endpoints remain.
- TypeScript, lint, build, scope-reduction checks, Phase 3/4/5 suites, lifecycle suite, admin phase 2 suite, numeric, advance, and financial idempotency regressions passed in this worktree.
- These deterministic checks do not claim an authenticated browser walkthrough or a production financial transaction test.
- Invoice and agreement PDF visual formatting was not changed.
