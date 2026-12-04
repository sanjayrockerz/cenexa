# 08 — CRM, Operations, Analytics & Reports

## 1. CRM, Calendar, Inquiries & Recruitment
- **Leads (`/admin/leads`, `src/lib/data/leads.ts`):** Create/edit lead, assign worker, Kanban/stage transitions, follow-up date, idempotent `convertLeadToCustomer` (persists `converted_customer_id` and returns existing customer on retry).
- **Inquiries (`/admin/inquiries`, `/api/inquiries`):** Website contact persistence -> `convertInquiryToLead` / `convertInquiryToCustomer` preserving inquiry history.
- **Calendar (`/admin/calendar`, `src/lib/data/calendar.ts`):** Meetings & marketing shoots with customer, worker, `PLANNED`/`DONE`/`RESCHEDULED` transitions (`rescheduleCalendarEvent` updates date/time in place without creating duplicates).
- **Recruitment (`/admin/management/internships`, `src/lib/data/internships.ts`):** Internal intake, status transitions, notes, private resume access. External Google Form sync is **BLOCKED** (no client form credentials).

## 2. Customer 360 Workspace & Section 8.3 Reports (`/admin/customers/[id]`, `/admin`, `/admin/finance/reports`)
- **Customer 360 Workspace (`src/app/admin/customers/[id]/page.tsx`):** Unified tabs for Overview (authoritative financial summary), Projects, Commercial Agreements/Subscriptions, Invoices, Payments, Advances & EMI, Refunds & Credit Notes (with voucher PDF links), Direct Expenses & Client Ad Funds (Model A & Model B), Meetings & Shoots, and Audit Activity, plus context-aware quick action links (`?customerId=...`).
- **Executive P&L (`dashboard-metrics.ts`):** Reconciles Invoiced, Collections, Refunds, Expenses, Payroll Accrued, Referrals Accrued, Client-Held Funds, Recoverable Spend, and **non-clamped Negative Profit/Loss** across `COMBINED`, `WEB_DEV`, `DIGITAL_MKT`.
- **Section 8.3 Report Explorer (`Section83ReportExplorer` + `detailed-reports.ts`, local uncommitted):** Supports all 11 report types (`GST`, `REVENUE_COLLECTION`, `ADVANCES`, `CREDIT_AGEING`, `EMI`, `REFUNDS`, `EXPENSES_BUDGET`, `WORKER_PAY` [MFA-gated], `REFERRALS`, `CLIENT_SPEND`, `PROFIT_LOSS`), `DAILY`/`WEEKLY`/`MONTHLY`/`QUARTERLY`/`YEARLY`/`CUSTOM` periods, Print, and formula-safe CSV export (`sanitizeCsvCell`).
- **Budget Control:** `ExpenseBudgetsPanel` implemented in `/admin/finance/expenses` (`getExpenseBudgets`, `upsertExpenseBudget`, `deleteExpenseBudget`).

## 3. Acceptance Cases
| Test ID | Objective | Navigation & Action | Expected Result & Status |
|---|---|---|---|
| **CRM-01** | Contact inquiry -> Lead -> Customer conversion | `/contact` -> `/admin/inquiries` -> `/admin/leads` -> Convert | `CUS-...` created; duplicate conversion blocked. **IMPLEMENTED** |
| **RPT-01** | GST CGST/SGST/IGST & Credit Ageing reports | `/admin/finance/reports` -> Select `GST` / `CREDIT_AGEING` -> Export CSV | Reconciled totals & formula-safe CSV downloaded. **IMPLEMENTED** (Local) |
| **RPT-02** | Negative profit preservation | Expenses > Revenue -> `/admin` & `/admin/finance/reports` | Negative net profit displayed accurately (`-₹...`). **IMPLEMENTED** |

---

## 4. Part 2 Remediation Additions (`RUN-P2-001`, 2026-12-04)
- **Leads Edit & Call Notes (`REQ-M10-01`):** `updateLead` (`src/lib/data/leads.ts`) + `Edit` modal in Sheet and Kanban views (`src/app/admin/leads/page.tsx`) with timestamped call/follow-up notes and `UPDATE_LEAD` audit logging.
- **Calendar Reschedule (`REQ-M10-02`):** `rescheduleCalendarEvent` wired to `Reschedule` button & date/time/notes modal in `src/app/admin/calendar/page.tsx`.
- **Private Internship Resume Storage (`REQ-M10-03`):** Public `/careers` (`InternshipApplicationForm` -> `/api/public/internships`, rate-limited, `%PDF-` magic-byte validated, private `internship-resumes` bucket with DB-failure cleanup) and admin `/api/admin/internships/resume` (`POST` + 300s `GET` signed URL) wired in `src/app/admin/management/internships/page.tsx`. Verified via `verify-part2.mjs` (`P2-T11..P2-T13`).
