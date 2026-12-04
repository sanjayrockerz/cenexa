# 12 — Documented Owner Acceptance Scorecard (`cenexasystems@gmail.com`)

**Documented Owner Acceptance Rate:** **`0 / 48` = `0.00%`**
**Production URL:** `https://cenexa-digital-studio.vercel.app`
**Status:** Every mandatory owner acceptance case below is **OWNER ACTION PENDING** (no genuine `cenexasystems@gmail.com` interactive production walkthrough has been recorded yet).

## Module-Level Owner Acceptance Summary

| Module | Mandatory Cases | Owner Accepted | Pending | Owner Acceptance % |
|---|---:|---:|---:|---:|
| M1 — Company, Customer & Worker Onboarding | 6 | 0 | 6 | 0.00% |
| M2 — Notifications & Payment Follow-ups | 4 | 0 | 4 | 0.00% |
| M3 — Refunds & Invoice Corrections | 4 | 0 | 4 | 0.00% |
| M4 — Project Management | 4 | 0 | 4 | 0.00% |
| M5 — Commercial Agreements & Subscriptions | 6 | 0 | 6 | 0.00% |
| M6 — Invoices, Payments & Settlement | 6 | 0 | 6 | 0.00% |
| M7 — Payroll & Worker Compensation | 4 | 0 | 4 | 0.00% |
| M8 — Expenses & Budget Management | 4 | 0 | 4 | 0.00% |
| M9 — Referrals & Client Advertising Funds | 3 | 0 | 3 | 0.00% |
| M10 — CRM & Operational Management | 3 | 0 | 3 | 0.00% |
| M11 — Central Customer Workspace | 2 | 0 | 2 | 0.00% |
| M12 — Analytics & Financial Reports | 2 | 0 | 2 | 0.00% |
| **Total** | **48** | **0** | **48** | **0.00%** |

---

## Mandatory Owner Acceptance Walkthrough Register (48 Cases)

| Test ID | Module | Business Objective | Exact Production Navigation | Required Genuine Inputs | Action / Button | Expected Result, DB, Finance & Related Effects | Observed Result | Owner Evidence | Status | Marks |
|---|---|---|---|---|---|---|---|---|---|---|
| **OWN-M1-01** | M1 | Disable public signup | Supabase Dashboard -> Auth -> Providers -> Email | Toggle Allow new users OFF | Save | `/auth/v1/settings` returns `disable_signup=true` | `disable_signup=false` | Pending | OWNER PENDING | 0 |
| **OWN-M1-02** | M1 | Enrol owner TOTP MFA | `/admin/login` -> `/admin/system/security` | 6-digit TOTP code | Confirm Enrolment | `admin_profiles.mfa_enabled=true`; unlocks Payroll/Reports | `mfa_enabled=false` | Pending | OWNER PENDING | 0 |
| **OWN-M1-03** | M1 | Save official company profile | `/admin/system/settings` | Legal name, GSTIN/non-GST, Bank/UPI, lead days | Save Settings | `agency_settings` persisted; reflects on PDFs & alerts | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M1-04** | M1 | Onboard genuine customer | `/admin/customers` | Company, contact, phone, address, division | Create Customer | `CUS-0001` created; visible in selectors & workspace | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M1-05** | M1 | Provision & verify worker login | `/admin/management/workers` -> `/worker/login` | `WRK-0001`, email, temp password, perms | Create Login | Worker sees only assigned work; `/admin` blocked | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M1-06** | M1 | Create & use custom fields | `/admin/system/settings` -> `/admin/customers` | Custom `TEXT`/`DROPDOWN` field | Save Field -> Save Customer | `custom_field_definitions` & `custom_field_values` saved | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M2-01** | M2 | Verify overdue/due-today alerts | `/admin/system/notifications` | Unpaid due invoice | Refresh Topbar | Popup + audio chime + filtered alert list | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M2-02** | M2 | Log payment follow-up | `/admin/system/notifications` | Activity=`CALL`, promised date, notes | Save Follow-up | `payment_followups` saved; survives reload | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M2-03** | M2 | Context Record Payment | `/admin/system/notifications` | Click `Record Payment` | Submit Payment | Opens `/admin/finance/payments?customerId=...` & settles | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M2-04** | M2 | Snooze & Resolve without fake pay | `/admin/system/notifications` | Snooze 24h / Actioned | Click Snooze / Actioned | `notification_states` updated; invoice balance unchanged | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M3-01** | M3 | Cancel unpaid invoice | `/admin/finance/invoices` | Unpaid `PENDING` row | Cancel Unpaid Invoice | `status='CANCELLED'`, 0 refunds, occurrence `ELIGIBLE` | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M3-02** | M3 | Partial refund & Credit Note PDF | `/admin/finance/refunds` | Paid invoice, payment, amount, mode, reason | Issue Refund -> Download PDF | `PARTIALLY_REFUNDED`, net collections reduced, PDF downloads | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M3-03** | M3 | Direct advance refund | `/admin/finance/refunds` | Unallocated advance order | Issue Advance Refund | `advance_orders.received_paise` reduced atomically | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M3-04** | M3 | Payment reversal | `/admin/finance/refunds` | Erroneous payment + reason | Reverse Payment | Payment removed; invoice balance restored | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M4-01** | M4 | Create project & assign team | `/admin/projects` | Customer, service, PM, workers, dates | Create Project | `PRJ-...`, `project_assignments`, `project_milestones` | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M4-02** | M4 | Reassign PM & add/remove worker | `/admin/projects/[id]` | New PM + reason; add/remove worker | Reassign / Assign / Remove | History recorded; worker portal updates | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M4-03** | M4 | Complete billable milestone | `/admin/projects/[id]` | Milestone status -> `COMPLETED` | Change Status | Generates 1 unique `billing_occurrences` row | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M4-04** | M4 | Complete project preserves SaaS | `/admin/projects/[id]` | Project status -> `COMPLETED` | Update Status | Project `COMPLETED`; linked `SAAS` stays `ACTIVE` | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-01** | M5 | One-time Website & Software agreements | `/admin/commercial/agreements` | Customer, `ONE_TIME` component | Create & Activate | Single occurrence eligible; no recurring schedule | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-02** | M5 | Hybrid & SaaS-only agreements | `/admin/commercial/agreements` | Impl + `MONTHLY` SaaS | Create & Activate | Separate one-time & monthly schedules | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-03** | M5 | Digital Mkt Monthly, Weekly & Annual Hosting | `/admin/commercial/agreements` | `WEEKLY`, `MONTHLY`, `YEARLY` | Create & Activate | Correct weekly/monthly/yearly next billing dates | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-04** | M5 | Milestone-based & Multi-agreement customer | `/admin/commercial/agreements` | `MILESTONE` trigger + 2nd agreement | Create & Activate | Independent agreements per customer | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-05** | M5 | Amend, Pause, Resume, Renew, Cancel | `/admin/commercial/agreements` | Active agreement | Amend / Pause / Renew | Version `v2` created; `v1` history preserved | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M5-06** | M5 | Verify `01:00 UTC` auto cron run | `/admin/commercial/agreements` | Wait for next `01:00 UTC` run | Inspect Scheduler History | `billing_execution_jobs` shows `COMPLETED` | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-01** | M6 | Draft -> Issue -> Download A4 PDF | `/admin/finance/invoices/new` -> `invoices` | Customer, mixed lines, GST | Save Draft -> Issue -> PDF | `INV-...` issued, snapshot frozen, multi-page PDF valid | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-02** | M6 | Duplicate invoice into Draft | `/admin/finance/invoices` | Existing invoice | Duplicate into Draft | New `DRAFT` invoice created safely | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-03** | M6 | Record Cash/UPI/Bank/Card/Cheque | `/admin/finance/payments` | Invoice, amount, mode, ref | Record Payment | `paid_paise` & `balance_paise` update atomically | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-04** | M6 | Advance order + allocation + split pay | `/admin/finance/advances` -> `payments` | Advance -> Settle -> Allocate -> Split | Allocate & Pay | 3 receipts total, ₹0 balance, no 4th receipt | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-05** | M6 | Credit invoice part payments | `/admin/finance/credit-emi` -> `payments` | `CREDIT` invoice + 3 part payments | Record Payments | Same invoice number retained; ageing updates | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M6-06** | M6 | EMI plan + monthly invoice + Consolidated PDF | `/admin/finance/credit-emi` | Principal, down pay, tenure | Create -> Invoice -> Collect -> PDF | Unique monthly invoices; Consolidated PDF unlocked | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M7-01** | M7 | Configure MFA-gated worker compensation | `/admin/finance/payroll` | TOTP unlock + salary/project/bank | Save Compensation | `worker_compensation_configs` saved | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M7-02** | M7 | Accrue salary, project pay & incentive | `/admin/finance/payroll` | Worker, period, amounts | Record Payroll Entry | Earned total updates; dup month salary blocked | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M7-03** | M7 | Give worker advance & recover | `/admin/finance/payroll` | Advance given -> recovery | Record Advance / Recovery | Advance balance & payable reduce without double cost | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M7-04** | M7 | Record payroll payout | `/admin/finance/payroll` | Payout amount, mode, ref | Record Payout | Payable liability reduced; concurrent overpay blocked | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M8-01** | M8 | Create expense & upload private receipt | `/admin/finance/expenses` | Amount, category, vendor, file | Save Expense | Expense saved; receipt opens via signed URL | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M8-02** | M8 | Shared 60/40 expense & unpaid settlement | `/admin/finance/expenses` | `SHARED` 60/40, `INCURRED_UNPAID` | Save -> Settle | Reconciles 60/40; Settle marks `PAID` | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M8-03** | M8 | Recurring expense schedule & Run Due | `/admin/finance/expenses` | Monthly/Yearly flag -> Run Due | Run Due Schedules | Generates `INCURRED_UNPAID` expense once | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M8-04** | M8 | Create/Edit expense budget & variance | `/admin/finance/expenses` | Period, category, division, amount | Save Budget | Under/Over budget variance & `OVER BUDGET` badge | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M9-01** | M9 | Register referral partner & payout | `/admin/management/referrals` | Partner, customer, rate/policy -> payout | Save -> Record Payout | Commission accrued & paid; balance accurate | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M9-02** | M9 | Client-funded ad deposit & spend (Model A) | `/admin/management/client-spend` | `PASS_THROUGH_FUND` deposit & spend | Save Entries | Balance reduces; excess spend blocked | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M9-03** | M9 | Agency recoverable spend -> rebill -> reimburse (Model B) | `/admin/management/client-spend` | `RECOVERABLE_POST_PAY` -> Rebill -> Recover | Save -> Rebill -> Recover | Remaining recoverable reduces cleanly | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M10-01** | M10 | Inquiry -> Lead -> Customer conversion | `/contact` -> `/admin/inquiries` -> `leads` | Inquiry -> Convert -> Convert | Convert Buttons | `CUS-...` created once; retry idempotent | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M10-02** | M10 | Schedule & complete meeting/shoot | `/admin/calendar` | Customer, date, time, worker | Save Event -> Complete | Calendar displays event; reminder clears on Done | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M10-03** | M10 | Internship intake & status flow | `/careers` -> `/admin/management/internships` | Applicant details -> `SHORTLISTED` | Submit -> Update Status | Applicant persisted & status updated | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M11-01** | M11 | Inspect complete Customer 360 workspace | `/admin/customers/[id]` | Customer with projects/agreements/invoices/spend | Switch all 10 tabs | All tabs & Financial Summary reconcile | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M11-02** | M11 | Context quick actions & archive/restore | `/admin/customers/[id]` | Click `+ New Invoice` -> Archive -> Restore | Navigate / Archive | Pre-selects customer; archive preserves all history | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M12-01** | M12 | Verify `/admin` dashboard & divisions | `/admin` | Switch `COMBINED` / `WEB_DEV` / `DIGITAL_MKT` | Toggle Filter | Metrics reconcile; negative loss not clamped | Not yet run | Pending | OWNER PENDING | 0 |
| **OWN-M12-02** | M12 | Export & print all 11 Section 8.3 reports | `/admin/finance/reports` | Select each report + date range + TOTP for `WORKER_PAY` | Export CSV / Print | Downloaded CSV matches filtered table & totals | Not yet run | Pending | OWNER PENDING | 0 |
