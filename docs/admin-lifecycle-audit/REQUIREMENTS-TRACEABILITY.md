# Requirements Traceability

Classification vocabulary: FULLY FUNCTIONAL, PARTIALLY FUNCTIONAL, DEMO ONLY, UI ONLY, MISSING, FAILED, BLOCKED BY INFRASTRUCTURE, BLOCKED BY CLIENT DECISION.

## Traceability matrix

| Requirement area | Classification | Confirmed implementation | Gap/evidence |
|---|---|---|---|
| Admin authentication | FAILED / BLOCKED BY INFRASTRUCTURE | [`src/middleware.ts`](../../src/middleware.ts), [`src/lib/auth/actions.ts`](../../src/lib/auth/actions.ts) | Login page fails because [`src/lib/auth/mfa.ts:9`](../../src/lib/auth/mfa.ts:9) exports a number from a server-action module. Demo cookie bypass remains. |
| Active admin role enforcement | PARTIALLY FUNCTIONAL | `getAdminSession()` checks `admin_profiles`; middleware checks only `supabase.auth.getUser()` | Middleware does not enforce admin profile role/status for authenticated Supabase users. |
| MFA step-up | FAILED | [`src/lib/auth/mfa.ts`](../../src/lib/auth/mfa.ts) and [`src/components/admin/mfa-stepup-dialog.tsx`](../../src/components/admin/mfa-stepup-dialog.tsx) | Module evaluation fails before browser use. Unconfigured mode accepts `123456`. |
| Customer master data | PARTIALLY FUNCTIONAL | [`src/lib/data/customers.ts`](../../src/lib/data/customers.ts), [`src/app/admin/customers/page.tsx`](../../src/app/admin/customers/page.tsx) | Missing country/source/referrer/owner/custom fields/history; JSON/client state; non-atomic code generation. |
| Lead conversion | DEMO ONLY | [`src/lib/data/leads.ts`](../../src/lib/data/leads.ts) | In-memory fixture mutation, repeat conversion allowed, fake email/address values. |
| Inquiry intake | PARTIALLY FUNCTIONAL | [`src/app/api/inquiries/route.ts`](../../src/app/api/inquiries/route.ts) | POST validates fields; storage is in memory; unauthenticated GET exposes all inquiries; no idempotency or WhatsApp forwarding. |
| Worker lifecycle | PARTIALLY FUNCTIONAL | [`src/lib/data/workers.ts`](../../src/lib/data/workers.ts), worker page | Basic CRUD and local MFA gating; no accounts, payroll ledger, payment history, assignment history or durable server authorization. |
| Service catalogue | PARTIALLY FUNCTIONAL | [`src/lib/data/services.ts`](../../src/lib/data/services.ts) | Only three seeded services; simple default rate/timeline; no agreement/subscription abstraction. |
| Customer ownership | MISSING | Customer/project types and Phase 3 migration | No separate onboarded-by, account manager, sales rep, project manager or responsibility-history model. |
| Project lifecycle | PARTIALLY FUNCTIONAL | [`src/lib/data/projects.ts`](../../src/lib/data/projects.ts), project pages | Basic create/status flow; no transactional aggregate, manager role, reassignment history, inactive-worker enforcement or project billing linkage. |
| Commercial agreements | MISSING | No agreement/subscription repository or table | One-time, recurring, hybrid, credit and EMI arrangements cannot coexist as independent customer agreements. |
| Invoice creation | PARTIALLY FUNCTIONAL / UNSAFE | [`src/lib/data/invoices.ts`](../../src/lib/data/invoices.ts), invoice pages | Integer calculations exist; drafts, payment state, snapshots, cancellation, credit notes and transaction safety are incomplete. |
| Invoice PDF | PARTIALLY FUNCTIONAL / UNSAFE | [`src/lib/pdf/invoice-pdf.ts`](../../src/lib/pdf/invoice-pdf.ts), PDF route | Generated PDF exists; route has no auth and generator has hardcoded/fallback values and weak pagination. |
| Payment ledger | PARTIALLY FUNCTIONAL / UNSAFE | [`src/lib/data/payments.ts`](../../src/lib/data/payments.ts) | Persisted only through local JSON path; no idempotency, locking, allocation integrity, overpayment/reversal/refund controls. |
| Advances | PARTIALLY FUNCTIONAL | [`src/lib/data/advances.ts`](../../src/lib/data/advances.ts) | Basic instalments and mark-paid action; no durable allocation, history, reversal or double-count prevention. |
| Credit | PARTIALLY FUNCTIONAL | invoice type and credit-aging UI | Aging includes all unpaid invoices; same-number/split/credit settlement rules are not implemented as a ledger. |
| EMI | DEMO ONLY | [`src/lib/data/credit-emi.ts`](../../src/lib/data/credit-emi.ts) | In-memory plans; no generated invoices, payments, consolidated document, settlement or history. |
| Refunds | DEMO ONLY | [`src/lib/data/refunds.ts`](../../src/lib/data/refunds.ts) | In-memory records; no original-payment linkage, approval, credit note or analytics reversal. |
| Expenses | PARTIALLY FUNCTIONAL | [`src/lib/data/expenses.ts`](../../src/lib/data/expenses.ts) | Basic create; no receipt, recurring, edit, project or client-recoverable workflow. |
| Payroll | MISSING | worker compensation fields only | No earned/paid/outstanding liability ledger, advances, recoveries or payment history. |
| Referrals | DEMO ONLY | [`src/lib/data/referrals.ts`](../../src/lib/data/referrals.ts) | In-memory partners/payouts; no realized-collection accrual or refund reversal. |
| Client funds/ad spend | DEMO ONLY | [`src/lib/data/client-spend.ts`](../../src/lib/data/client-spend.ts) | Local re-bill flag and random invoice reference; no invoice/ledger reconciliation. |
| Recurring billing | MISSING | [`src/lib/data/alerts.ts`](../../src/lib/data/alerts.ts) | Date calculations only; no scheduler, job durability, retries or duplicate prevention. |
| Dashboard metrics | DEMO ONLY | [`src/app/admin/page.tsx`](../../src/app/admin/page.tsx), [`src/data/admin-mock-data.ts`](../../src/data/admin-mock-data.ts) | Mock transactions, period multipliers and fixture values drive visible analytics. |
| Financial reports | DEMO ONLY | [`src/app/admin/finance/reports/page.tsx`](../../src/app/admin/finance/reports/page.tsx) | Mock service/aging arrays and hardcoded P&L values. |
| Notifications | UI ONLY | [`src/app/admin/system/notifications/page.tsx`](../../src/app/admin/system/notifications/page.tsx) | Resolve/snooze changes local React state; no persisted notification state or scheduler. |
| Recruitment | UI ONLY | [`src/app/admin/management/internships/page.tsx`](../../src/app/admin/management/internships/page.tsx) | Applicant list and status changes are hardcoded/local; no form ingestion or document storage. |
| Website reviews/testimonials | PARTIALLY FUNCTIONAL / UNSAFE | [`src/lib/data/website-content.ts`](../../src/lib/data/website-content.ts), website API routes | In-memory admin stores, public unverified review POST, duplicate tables and permissive storage policies. |
| Audit trail | PARTIALLY FUNCTIONAL | [`src/lib/data/audit.ts`](../../src/lib/data/audit.ts), audit migration | Local records exist, but actor is hardcoded and browser writes are not secure append-only audit events. |

## Confirmed versus suspected

### Confirmed

- Browser login HTTP 500.
- Demo cookie route works without real authentication.
- Client pages directly import repository functions.
- JSON/in-memory repositories are used by major modules.
- Dashboard/reports import mock data.
- Invoice issue can set paid state without a payment record.
- PDF and inquiry GET routes lack required authorization.
- Migration role/profile naming inconsistencies are present in source.

### Suspected until a real Supabase project is connected

- Whether every migration fails on application in the target project.
- Whether production RLS currently permits or denies specific operations.
- Whether any external cron/provider exists outside this repository.
- Whether customer/company/legal data in `data/cenexa-db.json` has been approved for production use.

