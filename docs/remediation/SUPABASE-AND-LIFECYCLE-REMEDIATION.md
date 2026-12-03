# Cenexa Systems — Authoritative Remediation & Status Register (Groups 1–6)

**Target Supabase Project:** `ikchhmobasrcgtwmzdcq` (`https://ikchhmobasrcgtwmzdcq.supabase.co`)
**PostgreSQL Endpoint:** Supabase Session Pooler (`aws-0-ap-northeast-1.pooler.supabase.com:5432`)
**Git Revision:** `master` @ `c4671e8` (clean worktree prior to this report update)
**Migrations Applied:** `18 / 18` (`0` pending)
**Public Tables:** `51` (`rls_disabled = 0`)
**Generated Database Types:** `src/types/database.types.ts` (`89,771` bytes, regenerated from live schema)

---

## Checkpoint 1 — Report Reconciliation

Previous reports showed `13 migrations / 50 tables / 90 lint warnings` (Groups 5–6) vs. `18 migrations / 51 tables / 83 lint warnings` (Groups 1–4) because Groups 5–6 ran before the 5 Group 4 financial integrity migrations (`20261203000004`–`20261203000008`) were pushed and unused imports were cleaned. Both workstreams coexist on `master` (`c4671e8`), and the live Supabase database matches `18 / 18` migrations and `51` public tables with `0` RLS-disabled tables.

---

## Group Status Register

| Group | Scope | Final Status | Key Evidence |
|---|---|---|---|
| **GROUP 1** | Authentication, Security & Infrastructure | **PARTIAL** | Exclusive `SUPER_ADMIN` (`cenexasystems@gmail.com`); RLS enabled on all `51/51` public tables (`anon` query = `0` rows, `anon` financial RPC denied); `CRON_SECRET` configured locally & in Vercel (`production`); unauthenticated `/api/admin/invoices/[id]/pdf`, `/api/admin/expenses/receipt`, and `/api/internal/billing/scheduler` return `401`; authorized scheduler with Bearer `CRON_SECRET` returns `200`; Playwright verified `/admin` redirect to `/admin/login`, unauthorized email rejection, generic forgot-password message, and `/admin/reset-password` invalid/expired guard. **Pending owner action:** interactive browser login with owner credentials & TOTP MFA enrolment (`mfa_enabled=false`). |
| **GROUP 2** | Customer, Worker & Project Management | **PASS** | Supabase CRUD (`customers.ts`, `workers.ts`, `projects.ts`, `services.ts`), customer ownership reassignment & history (`/admin/management/ownership`), project PM reassignment (`/admin/projects/[id]`), and worker deactivation with liability preservation verified against live DB (`verify-checkpoints-2-6.mjs`). |
| **GROUP 3** | Commercial Agreements & Subscriptions | **PASS** | Flexible multi-component commercial agreements (`/admin/commercial/agreements`, `agreements.ts`), month-end/leap-year `advance_billing_date` (`2026-01-31` → `2026-02-28`, `2024-01-31` → `2024-02-29`), and concurrent `process_due_billing_schedules` deduplication verified against live DB (`verify-checkpoints-2-6.mjs`). |
| **GROUP 4** | Billing, Payments & Financial Management | **PASS** | Atomic RPCs (`record_payment_atomic`, `settle_advance_instalment_atomic`, `allocate_advance_to_invoice_atomic`, `process_refund_atomic`, `invoice_from_billing_occurrence`, `cancel_invoice_atomic`), Scenarios 1–4, 7–9, 11 verified (`verify-groups-1-4.mjs`); Scenario 5 (Credit partial settlement), Scenario 6 (EMI exact paise rounding), Scenario 12 (unauthorized RPC/RLS denial) verified (`verify-checkpoints-2-6.mjs`); Scenario 10 (Multi-page Invoice PDF with 45 line items & snapshots) verified (`%PDF-`, `4` pages, `11,926` bytes via `verify-pdf-multipage.mjs`). |
| **GROUP 5** | Payroll, Expenses & Business Costs | **PASS** | Effective-dated MFA-protected worker compensation & payroll ledger (`payroll.ts`, `/admin/finance/payroll`), project-linked & reconciled shared expenses (`expenses.ts`, `/admin/finance/expenses`), private `expense-receipts` storage (`/api/admin/expenses/receipt`), Model A/B client ad funds & recoveries (`client-spend.ts`), and referral policies (`referrals.ts`, CAPPED policy & duplicate-payment accrual unique index `23505`). Scenarios A–D, F–I verified (`verify-groups-5-6.mjs`) and Scenario E verified (`verify-checkpoints-2-6.mjs`). |
| **GROUP 6** | CRM, Operations & Business Analytics | **PASS** | Leads (`/admin/leads`), inquiries (`/admin/inquiries`), calendar (`/admin/calendar`), customer 360 workspace (`/admin/customers/[id]`), internships (`internships.ts`), persistent notifications (`alerts.ts`), authoritative non-clamped P&L & negative-loss reconciliation (`-₹40,000` verified in `verify-groups-5-6.mjs`), and formula-safe CSV exports (`/admin/finance/reports`) wired to live Supabase data. |
| **GROUP 7** | Public Website Regression | **PASS** | Independent Playwright Chromium verification on `next start -p 3099` across Desktop (`1440x900`) and Mobile (`390x844`) for `/`, `/portfolio`, `/careers`, `/contact`: HTTP `< 400`, Instagram Reels, Reviews/Testimonials, WhatsApp link, and Footer verified with `0` console errors and `0` uncaught page errors (`verify-playwright.mjs`). |

---

## Verification Summary (Current Revision)

- `npx tsc --noEmit`: **0 errors** (exit code `0`)
- `npm run lint`: **0 errors, 83 warnings** (exit code `0`)
- `verify-checkpoints-2-6.mjs`: **PASSED** (Checkpoints 2–6, live Supabase DB, cleaned up to `0` test business rows)
- `verify-pdf-multipage.mjs`: **PASSED** (Scenario 10: `%PDF-`, `4` pages, `11,926` bytes)
- `verify-playwright.mjs`: **PASSED** (API `401`/`200`, Group 1 Auth UI, Group 7 Desktop & Mobile public website regression with `0` console/page errors)
- Genuine pre-existing worker `WRK-0001` (`Moti`) preserved; all synthetic test rows cleaned up (`customers=0`, `projects=0`, `invoices=0`, `payments=0`, `emis=0`, `referrals=0`).
