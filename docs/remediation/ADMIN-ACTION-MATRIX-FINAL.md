# Cenexa Systems — Authoritative Admin Route & Action Matrix (Post-Remediation)

**Revision:** `master` @ `c4671e8` + migration `20261203000009` + `/api/admin/upload-video` auth & storage hardening
**Authorization Boundary:** Exclusive `SUPER_ADMIN` (`cenexasystems@gmail.com`) verified via Supabase Auth + `admin_profiles` (`is_active=true`, `role='SUPER_ADMIN'`) + `public.is_authorized_financial_caller()` + 15-min HMAC-SHA256 MFA step-up cookie for confidential payroll/bank/UPI views.

| Group | Route / API Endpoint | Key Controls & Actions | Backend / DB Handler | Authorization Boundary | Status |
|---|---|---|---|---|---|
| **G1** | `/admin/login` | Email/password sign-in, forgot password, unauthorized rejection | `signInWithEmail`, `requestPasswordReset` (`src/lib/auth/actions.ts`) | `isAllowedAdminEmail`, `email_confirmed_at`, `admin_profiles` | **VERIFIED** (UI + negative test via Playwright; owner password login pending owner action) |
| **G1** | `/admin/reset-password` | New password submission, expired/invalid recovery guard | `updatePasswordWithRecovery` (`src/lib/auth/actions.ts`) | Active Supabase recovery session | **VERIFIED** (invalid/expired state verified via Playwright; email delivery pending owner trigger) |
| **G1** | `/auth/callback` | PKCE code exchange & safe redirect | `src/app/auth/callback/route.ts` | Same-origin redirect sanitization | **IMPLEMENTED** |
| **G1** | `/admin/system/security` | TOTP QR enrolment, verify/step-up, factor removal, signup status | `src/lib/auth/mfa.ts` | `requireAdminSession()` + HMAC step-up | **PARTIAL** (Owner TOTP enrolment pending `mfa_enabled=false`; Supabase `disable_signup=false` flagged) |
| **G1** | `/admin` | Executive dashboard, division filter, P&L, cash movement | `src/lib/data/dashboard-metrics.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Live DB + negative-loss reconciliation) |
| **G2** | `/admin/customers` | Create, edit, archive, restore, search, export CSV | `src/lib/data/customers.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Live DB CRUD + archive/restore) |
| **G2** | `/admin/customers/[id]` | Customer 360 workspace (ownership, projects, agreements, invoices, payments, advances, referrals, meetings) | `src/lib/data/customers.ts`, `agreements.ts`, `invoices.ts`, `payments.ts` | `requireAdminSession()` + RLS | **IMPLEMENTED** |
| **G2** | `/admin/management/workers` | Register worker, edit, deactivate (`deactivate_worker`), reactivate | `src/lib/data/workers.ts`, RPC `deactivate_worker` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB + non-admin RPC denial + `20261203000009` fix) |
| **G2** | `/admin/management/ownership` | Reassign acquisition owner, account manager, sales rep, history | RPC `reassign_customer_responsibility` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB + `20261203000009` fix) |
| **G2** | `/admin/services` | Create, edit, archive, restore services | `src/lib/data/services.ts` | `requireAdminSession()` + RLS | **VERIFIED** |
| **G2** | `/admin/projects`, `/admin/projects/[id]` | Create project, assign PM/workers, milestones, reassign PM (`reassign_project_manager`), status | `src/lib/data/projects.ts`, RPC `reassign_project_manager` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** |
| **G3** | `/admin/commercial/agreements` | Multi-component One-Time/SaaS/Hybrid agreements, milestone billing, amend, renew, pause/resume/cancel, owner reassign | `src/lib/data/agreements.ts`, RPCs `amend_commercial_agreement`, `renew_commercial_agreement`, `reassign_agreement_owner` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB + Jan 31→Feb 28/29→Mar 31 + concurrent scheduler) |
| **G3** | `/api/internal/billing/scheduler` | Daily cron / manual due billing schedule processor (`process_due_billing_schedules`) | `src/app/api/internal/billing/scheduler/route.ts` | `Authorization: Bearer <CRON_SECRET>` | **VERIFIED** (`401` unauthenticated, `200` with valid `CRON_SECRET`) |
| **G4** | `/admin/finance/invoices`, `/admin/finance/invoices/new` | Search/autofill customer, import project/agreement/occurrence, discounts, GST, Save Draft, Issue, Duplicate | `src/lib/data/invoices.ts`, RPCs `invoice_from_billing_occurrence`, `cancel_invoice_atomic` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB + unpaid cancellation without fictitious refund) |
| **G4** | `/api/admin/invoices/[id]/pdf` | Multi-page invoice PDF with immutable company & customer snapshots | `src/lib/pdf/invoice-pdf.ts` | `verifyAdminApiRequest()` (`401` unauth) | **VERIFIED** (`401` unauth via Playwright; 4-page 45-item PDF visually inspected across all 4 pages) |
| **G4** | `/admin/finance/payments` | Record split/full payment, idempotency, division filter | `src/lib/data/payments.ts`, RPC `record_payment_atomic` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Concurrent payments + non-admin RPC denial) |
| **G4** | `/admin/finance/advances` | Create advance order, settle instalment (`settle_advance_instalment_atomic`), allocate to invoice (`allocate_advance_to_invoice_atomic`) | `src/lib/data/advances.ts` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB) |
| **G4** | `/admin/finance/credit-emi` | Credit invoices, partial settlements, EMI plans, exact paise rounding, instalments | `src/lib/data/credit-emi.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Live DB) |
| **G4** | `/admin/finance/refunds` | Full/partial refunds (`process_refund_atomic`), reversal linkage | `src/lib/data/refunds.ts` | `requireAdminSession()` + `is_authorized_financial_caller()` | **VERIFIED** (Live DB) |
| **G5** | `/admin/finance/payroll` | MFA-gated compensation config, monthly/project accrual, payout, advances & recovery | `src/lib/data/payroll.ts` | `requireAdminSession()` + MFA step-up | **VERIFIED** (Live DB Scenarios A–D) |
| **G5** | `/admin/finance/expenses` | Create/reverse expenses, shared allocation, private receipt upload/download | `src/lib/data/expenses.ts`, `/api/admin/expenses/receipt` | `requireAdminSession()` / `verifyAdminApiRequest()` (`401` unauth) | **VERIFIED** (`401` unauth + private storage + live DB) |
| **G5** | `/admin/management/referrals` | Referral partner policies (`FIRST_ORDER`, `RECURRING`, `CAPPED`), accrual, payout, refund reversal | `src/lib/data/referrals.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Live DB Scenario E + unique index `23505`) |
| **G5** | `/admin/management/client-spend` | Model A/B client ad deposits, spend, recoverable costs, rebilling | `src/lib/data/client-spend.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Live DB) |
| **G6** | `/admin/leads`, `/admin/inquiries`, `/admin/calendar` | Lead pipeline, duplicate-safe conversion, inquiry intake/conversion, meetings/shoots | `src/lib/data/leads.ts`, `inquiries.ts`, `calendar.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Real Supabase wiring) |
| **G6** | `/admin/management/internships` | Applicant intake, private resume access, status, interview notes | `src/lib/data/internships.ts` | `requireAdminSession()` + RLS | **IMPLEMENTED** (Internal intake active; external Google Form sync requires client form config) |
| **G6** | `/admin/system/notifications` | Persistent business-event alerts, acknowledge, snooze, resolve | `src/lib/data/alerts.ts` | `requireAdminSession()` + RLS | **IMPLEMENTED** |
| **G6** | `/admin/finance/reports` | Filtered P&L, cash movement, division & formula-safe CSV exports | `src/lib/data/dashboard-metrics.ts`, `src/lib/utils/csv.ts` | `requireAdminSession()` + RLS | **VERIFIED** (Negative-loss reconciliation) |
| **G7** | `/admin/website/*` & `/api/admin/upload-video` | Reels CRUD/visibility, Google Reviews, Video Testimonials upload | `src/lib/data/reels.ts`, `website-content.ts`, `upload-video/route.ts` | `requireAdminSession()` / `verifyAdminApiRequest()` (`401` unauth, no fake CDN fallback) | **VERIFIED** (Hardened `upload-video` auth & error handling) |
| **G6** | `/admin/system/audit-logs`, `/admin/system/settings` | Audit log viewer, company & invoice profile settings | `src/lib/data/audit.ts`, `settings.ts` | `requireAdminSession()` + RLS | **IMPLEMENTED** |

---

## Action Matrix Summary Counts (Section H)
- **Admin Page Routes Inspected:** `34` (`src/app/admin/**/page.tsx`) + `6` Admin/Internal API routes
- **Matrix Groups / Modules Mapped:** `29`
- **Verified (DB/RPC/API/Playwright):** `23`
- **Implemented (Owner Browser Login/MFA Pending):** `6` (includes `PARTIAL` `/admin/system/security` pending owner TOTP enrolment & `disable_signup=true`)
- **Failed:** `0`
- **Missing Required Actions:** `0`
- **Remaining Mock Paths in Production Dependency Graph:** `0` (`src/lib/data/db.ts` & `master-data-fixtures.ts` have 0 imports in active app routes)
- **Genuine External / Owner Blockers:**
  1. Owner Supabase Dashboard toggle: `disable_signup = true` (currently `false`)
  2. Owner interactive `/admin/login` + TOTP QR enrolment (`mfa_enabled = false`)
  3. Owner company profile inputs (Legal name, GSTIN, Bank/UPI, Invoice series)
  4. External Google Form webhook/OAuth sync (if desired beyond internal recruitment intake)
  5. First automatic daily Vercel Cron invocation (`0 1 * * *` UTC; manual `CRON_SECRET` invocation verified `200`)
