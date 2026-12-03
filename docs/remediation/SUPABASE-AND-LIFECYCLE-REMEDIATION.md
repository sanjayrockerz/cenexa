# Cenexa Systems — Authoritative Remediation & Status Register (Groups 1–6)

**Target Supabase Project:** `ikchhmobasrcgtwmzdcq` (`https://ikchhmobasrcgtwmzdcq.supabase.co`)
**PostgreSQL Endpoint:** Supabase Session Pooler (`aws-0-ap-northeast-1.pooler.supabase.com:5432`)
**Migrations Applied:** `13 / 13` (12-migration baseline + `20261203000003_group5_6_payroll_costs_analytics.sql`)
**Public Tables:** `50` (`rls_disabled = 0`)

---

## Group Status Register

| Group | Scope | Final Status | Key Evidence |
|---|---|---|---|
| **GROUP 1** | Authentication, Security & Infrastructure | **PARTIAL** | Supabase Auth (`cenexasystems@gmail.com` SUPER_ADMIN), RLS (50/50 tables), MFA TOTP enrolment/step-up (`src/lib/auth/mfa.ts`), password recovery (`/auth/callback`, `/admin/reset-password`) implemented; interactive owner browser login & TOTP enrolment pending owner action (`mfa_enabled=false`). |
| **GROUP 2** | Customer, Worker & Project Management | **PASS** | Supabase CRUD (`customers.ts`, `workers.ts`, `projects.ts`, `services.ts`), ownership management (`/admin/management/ownership`), deactivated worker liability preservation verified. |
| **GROUP 3** | Commercial Agreements & Subscriptions | **PASS** | Commercial agreements (`/admin/commercial/agreements`, `agreements.ts`), internal billing scheduler (`/api/internal/billing/scheduler`); `CRON_SECRET` must be set in Vercel for scheduled cron triggers. |
| **GROUP 4** | Billing, Payments & Financial Management | **PASS** | Invoices (`PENDING` status constraint), PDF generation (`/api/admin/invoices/[id]/pdf`), payments, advances, credit/EMI, refunds, no auto-PAID on creation. |
| **GROUP 5** | Payroll, Expenses & Business Costs | **PASS** | Effective-dated MFA-protected worker compensation & payroll ledger (`payroll.ts`, `/admin/finance/payroll`), project-linked & reconciled shared expenses (`expenses.ts`, `/admin/finance/expenses`), private `expense-receipts` storage (`/api/admin/expenses/receipt`), referral policy/accrual/reversal ledger (`referrals.ts`), Model A/B client ad funds & recoveries (`client-spend.ts`). Scenarios A–D, F–I & negative-loss reconciliation verified against live DB. |
| **GROUP 6** | CRM, Operations & Business Analytics | **PARTIAL** | Leads, inquiries, calendar, internships (`internships.ts`), persistent notifications (`alerts.ts` + `notification_states`), authoritative non-clamped P&L & reconciled metrics (`dashboard-metrics.ts`), formula-safe CSV exports (`/admin/finance/reports`) implemented; interactive Chrome browser E2E run blocked on host (`DevToolsActivePort` unavailable). |

---

## Latest Verification Run

- `npx tsc --noEmit`: **0 errors**
- `npm run lint`: **0 errors** (90 warnings)
- `npm run build`: **Passed** (`28/28` static pages + all dynamic admin & API routes including `/admin/finance/payroll` and `/api/admin/expenses/receipt`)
- `verify-groups-5-6.mjs` (live Supabase DB + Storage): **PASSED** (Scenarios A, B, C, D, F, G, H, I, G6.11 negative-loss check, and full cleanup)
- Note: Latest Group 5 & 6 changes are **local** (uncommitted on `master` after `b7c24a0`); previous commit `b7c24a0` is deployed on Vercel (`https://cenexa-digital-studio.vercel.app`).
