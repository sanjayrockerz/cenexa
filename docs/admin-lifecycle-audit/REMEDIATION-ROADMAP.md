# Remediation Roadmap R0–R9

Complexity is relative delivery effort: S, M, L or XL. No phase should silently decide the unresolved accounting policies listed in the requirements.

## R0 — Infrastructure, authentication and real persistence

**Priority:** Blocker. **Complexity:** XL.

- **Confirmed defects:** MFA module runtime failure; demo cookie/credentials; middleware role gap; no active Supabase environment; client-side repository calls; JSON/in-memory persistence; incomplete server authorization.
- **Missing requirements:** Working login, active-admin enforcement, MFA step-up, server-only mutations, transaction boundary, secret configuration, private document access, secure audit actor identity.
- **Reusable implementation:** [`src/middleware.ts`](../../src/middleware.ts), [`src/lib/auth/actions.ts`](../../src/lib/auth/actions.ts), Supabase client/server helpers, existing migrations, `getAdminSession()`, audit schema.
- **Files/modules:** `src/lib/auth/*`, `src/middleware.ts`, all `/admin` page data calls, `src/lib/data/db.ts`, API routes, `src/lib/data/audit.ts`, `.env.example`, migration policies.
- **Database changes:** Correct role/profile policies; verify migration order; add server-side audit actor fields; create transaction/RPC conventions; apply RLS against active admin roles.
- **Dependencies:** Client supplies Supabase project, redirect URLs, admin identities and MFA policy.
- **Security:** Remove demo login from production; deny by default; check role/status on every server action/API; private storage; no credential logging.
- **Acceptance criteria:** Browser login renders; invalid users are rejected; active admin can access allowed modules; unauthorized user receives 401/403; one mutation persists after reload/new session; MFA protects confidential routes.
- **Exact prerequisite:** Approved Supabase project and environment secrets; approved roles and MFA delivery/window.

## R1 — Customer, worker and service master data

**Priority:** High. **Complexity:** L.

- **Confirmed defects:** Incomplete customer fields; non-atomic JSON codes; incomplete worker lifecycle; only three useful seeded services; partial validation.
- **Missing requirements:** Country/source/referrer/custom fields; worker compensation/payment model; service categories and independent commercial attributes; active-record selectors.
- **Reusable implementation:** Existing CRUD UI and Zod schemas in `src/lib/data/customers.ts`, `workers.ts`, `services.ts`; Phase 3 migration tables and sequences.
- **Files/modules:** Customer/worker/service pages and repositories; `src/types/admin.ts`; Phase 3 migration; selector components; audit helpers.
- **Database changes:** Add customer ownership references/custom-field values; worker account/status/compensation structures; service catalogue categories and billing options; use DB sequences/RPCs.
- **Dependencies:** R0 persistence/auth; approved service catalogue, worker roles and compensation policy.
- **Security:** Finance-only compensation access; active-admin authorization; no sensitive payout data in client bundles.
- **Acceptance criteria:** CRUD persists through a new session; duplicate and required-field rules are server-enforced; codes remain unique under concurrent requests; inactive workers cannot be newly assigned.
- **Exact prerequisite:** R0 complete and service/worker master list approved.

## R2 — Customer onboarding, ownership and project lifecycle

**Priority:** High. **Complexity:** XL.

- **Confirmed defects:** Lead/inquiry conversion is non-idempotent/in-memory; ownership roles are absent; project creation is a JSON aggregate without transaction/history.
- **Missing requirements:** Onboarded-by, account manager, sales representative, project manager, execution responsibilities, history and conversion audit.
- **Reusable implementation:** Existing customer detail, lead, inquiry and project UI; Phase 3 project/service/assignment/milestone tables.
- **Files/modules:** `customers.ts`, `leads.ts`, `inquiries.ts`, `projects.ts`; customer/project pages; conversion API/server actions; ownership components.
- **Database changes:** Customer responsibility/history tables; conversion idempotency keys; project manager and assignment-history tables; transactional project creation RPC/service.
- **Dependencies:** R0/R1; approved responsibility vocabulary and reassignment policy.
- **Security:** Server-side customer/project authorization; preserve historical actor and ownership records; prevent inactive worker assignment.
- **Acceptance criteria:** Manual, lead, inquiry and referral onboarding create exactly one customer; all required fields persist; project creation either commits the complete aggregate or safely rolls back; customer and worker profiles show linked projects.
- **Exact prerequisite:** R1 stable and ownership responsibilities approved.

## R3 — Commercial agreements, one-time, recurring and hybrid billing architecture

**Priority:** High. **Complexity:** XL.

- **Confirmed defects:** No agreement/subscription abstraction; service category, rate and timeline are conflated; no renewal lifecycle.
- **Missing requirements:** Independent agreement rate/frequency/quantity/dates/worker/tax/status; one-time, advance, milestone, retainer, SaaS, licence, hybrid, credit and EMI arrangements.
- **Reusable implementation:** Existing service/project item snapshots and billing timeline fields; Phase 3 service/project tables.
- **Files/modules:** New agreement/subscription repository and UI; service/project types; invoice import logic; migrations; customer detail tabs.
- **Database changes:** Agreement, agreement-item, price-snapshot, renewal and lifecycle-event tables; immutable effective pricing.
- **Dependencies:** R1/R2; approved commercial and accounting policies.
- **Security:** Agreement changes require authorization and audit; historical rates cannot be rewritten by catalogue edits.
- **Acceptance criteria:** One customer can hold simultaneous one-time, monthly, retainer and annual agreements; completing a project does not cancel unrelated agreements; each agreement has independent status and next billing date.
- **Exact prerequisite:** Approved policy decisions for tax, revenue recognition, renewal and proration.

## R4 — Unified billing, professional invoice generation and document access

**Priority:** High. **Complexity:** XL.

- **Confirmed defects:** Draft/issued semantics incomplete; invoice can be auto-paid; immutable snapshots incomplete; PDF route unauthenticated; PDF layout hardcoded/single-page.
- **Missing requirements:** Unified line import from projects/agreements, custom fields, terms, tax snapshots, document lifecycle, credit-note/cancellation, secure PDF/print/share.
- **Reusable implementation:** `createInvoice` calculations, invoice UI, PDF library and print modal.
- **Files/modules:** `invoices.ts`, invoice pages/components, `src/lib/pdf/invoice-pdf.ts`, PDF route, invoice migrations.
- **Database changes:** Immutable invoice/header/item snapshots, status-transition history, document metadata, credit notes and cancellation records.
- **Dependencies:** R0–R3; approved numbering, GST and document policy.
- **Security:** Server authorization, private storage, signed/short-lived document URLs, no public invoice IDs.
- **Acceptance criteria:** Draft remains draft; issue does not imply payment; PDF totals equal persisted totals; multi-page A4 documents render long descriptions, tax, INR, amount-in-words and instructions correctly; historical documents remain unchanged.
- **Exact prerequisite:** R3 agreement model and invoice policy approval.

## R5 — Payments, advances, credit, EMI and settlement

**Priority:** Critical finance. **Complexity:** XL.

- **Confirmed defects:** No idempotency/locking/overpayment protection; advance allocation is not a ledger; EMI/refunds are in memory; no reversal/credit-note flow.
- **Missing requirements:** Split/full/partial settlement, payment modes, advance application, credit aging, EMI schedule/payment/final document, refunds and reversals.
- **Reusable implementation:** Payment/advance UI, integer paise calculations, existing payment and advance tables.
- **Files/modules:** `payments.ts`, `advances.ts`, `credit-emi.ts`, `refunds.ts`, billing pages, settlement APIs/RPCs, migrations.
- **Database changes:** Payment transaction and allocation tables; idempotency keys; advance ledger; EMI instalments; refund/reversal/credit-note tables; immutable financial events.
- **Dependencies:** R4; approved revenue recognition, refund approval, EMI charge and late-fee policies.
- **Security:** Finance/admin roles, confidential step-up, no deletion of financial records, approval separation for refunds.
- **Acceptance criteria:** Concurrent duplicate submissions settle once; overpayment is rejected or recorded as approved credit; advance is not counted twice; refunds reverse linked analytics; invoice number remains stable across part-payments.
- **Exact prerequisite:** R4 document/status model and written finance policy decisions.

## R6 — Expenses, payroll, referrals and client fund management

**Priority:** High. **Complexity:** XL.

- **Confirmed defects:** Expense create only; no receipt/recurring/recoverable linkage; no payroll ledger; referrals and client spend are in memory.
- **Missing requirements:** Operating/project/shared expenses, worker earned/paid/outstanding, advances/recoveries, realized-collection referral commissions, client-funded spend reconciliation.
- **Reusable implementation:** Expense, worker compensation and referral/client-spend UI; Phase 4/5 tables.
- **Files/modules:** `expenses.ts`, `workers.ts`, `referrals.ts`, `client-spend.ts`, finance pages, migrations and storage.
- **Database changes:** Expense attachments/recurrence/allocation; payroll liability and payout tables; referral accrual/reversal ledger; client-fund ledger and invoice linkage.
- **Dependencies:** R1, R5 and approved compensation/referral/client-spend policies.
- **Security:** Private receipts and payout information; finance-only access; approval and audit for payouts.
- **Acceptance criteria:** Worker payment cannot duplicate recognized expense; referral accrues only on realized collection and reverses on refund; client spend reconciles to invoice or pass-through balance; receipts persist privately.
- **Exact prerequisite:** Approved compensation, referral and client-fund accounting policies.

## R7 — Live analytics, reminders and recurring invoice scheduling

**Priority:** High. **Complexity:** XL.

- **Confirmed defects:** Dashboard/reports are mock; alerts are calculated only; no scheduler or durable jobs; P&L omits major liabilities/costs.
- **Missing requirements:** Ledger-derived metrics, division/date filters, renewal alerts, job retries, failed billing jobs, recurring invoice duplicate prevention.
- **Reusable implementation:** `dashboard-metrics.ts`, `alerts.ts`, report UI and notification UI as presentation shells.
- **Files/modules:** Dashboard/report pages, metrics repository, alert repository, notification tables, scheduler/cron endpoint, agreement/invoice services.
- **Database changes:** Materialized/derived reporting views as appropriate; notification/job tables; scheduler execution and idempotency records.
- **Dependencies:** R3–R6; production job runner decision.
- **Security:** Metrics respect role/division; financial reports require step-up; scheduler endpoints authenticated and replay-safe.
- **Acceptance criteria:** Empty database displays zeros; every figure traces to ledger records; filters reconcile; recurring jobs are durable/retryable/idempotent; overdue alerts persist and actions are audited.
- **Exact prerequisite:** Settled financial ledger and chosen scheduler/runtime.

## R8 — CRM, recruitment and website integration

**Priority:** Medium. **Complexity:** L.

- **Confirmed defects:** Inquiry storage and conversion incomplete; internships hardcoded; website content in memory; public reviews unverified; duplicate testimonial tables/storage policies.
- **Missing requirements:** Durable inquiry/CRM history, approved careers form integration, verified review workflow, private media storage and role-scoped content management.
- **Reusable implementation:** Contact/inquiry API, website settings UI, reviews/testimonials/reels pages and content migrations.
- **Files/modules:** Inquiry/review/content repositories and APIs; internship page; Phase 5/6/reels migrations; storage helpers.
- **Database changes:** Inquiry history/conversion links; recruitment submission references; single testimonial model; verification/source fields; private media metadata.
- **Dependencies:** R0 authorization; client-approved Google Forms, WhatsApp destination and approved testimonials/media.
- **Security:** No public PII listing; verified-source workflow; private uploads; active-admin role policies.
- **Acceptance criteria:** Inquiry persists and converts once; careers links route to approved forms; only approved reviews publish; media is private to admins and public only through approved published records.
- **Exact prerequisite:** Client supplies approved content/forms and confirms public testimonial policy.

## R9 — Complete authenticated browser acceptance and client handover

**Priority:** Release gate. **Complexity:** L.

- **Confirmed defects:** Existing tests are largely source/fixture assertions; no package test script; current browser login fails.
- **Missing requirements:** Authenticated multi-session browser tests, database reset/fixture strategy, financial reconciliation tests, security regression tests and handover evidence.
- **Reusable implementation:** Playwright tests under `tests/`, existing viewport scripts, phase acceptance files.
- **Files/modules:** `package.json` scripts, Playwright tests, auth helpers, test fixtures, CI configuration, handover docs.
- **Database changes:** Test-only isolated project/seed/reset strategy; no production mutations.
- **Dependencies:** R0–R8 complete; staging Supabase project and approved test identities.
- **Security:** Test credentials isolated; no production data; no secrets in logs; verify 401/403 and RLS paths.
- **Acceptance criteria:** At 1440, 1280, 1024, 768 and 390 widths, authenticated workflows pass; reload/new session persistence passes; financial totals reconcile; duplicate/concurrency/refund cases pass; no demo wording or bypass remains.
- **Exact prerequisite:** All remediation phases complete in staging and client policies signed off.

