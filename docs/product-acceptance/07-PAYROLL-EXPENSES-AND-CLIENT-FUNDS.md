# 07 — Payroll, Expenses, Referrals & Client Advertising Funds

## 1. Workers & Payroll (`/admin/finance/payroll`, `src/lib/data/payroll.ts`)
- **Capabilities:** Effective-dated `worker_compensation_configs` (Monthly salary, Project pay, Fixed/Percentage incentives, Bank/UPI payout details), atomic `record_payroll_entry_atomic` RPC (`SELECT ... FOR UPDATE` on `workers`, prevents duplicate `SALARY_ACCRUAL` for the same `(worker_id, period_month)`, prevents concurrent over-payout and over-recovery), `worker_payroll_ledger` (`SALARY_ACCRUAL`, `PROJECT_COMPENSATION`, `INCENTIVE_ACCRUAL`, `PAYOUT`, `ADVANCE_GIVEN`, `ADVANCE_RECOVERY`, `ADJUSTMENT`), outstanding liability preservation after deactivation.
- **Authorization:** Strictly gated by `requireMfaStepUpIfEnrolled()` (`MFA_ENROLLMENT_REQUIRED` when `mfa_enabled=false`, `MFA_STEP_UP_REQUIRED` when 15-min cookie expired).
- **Status:** **IMPLEMENTED** (Local; ₹27k earned -> ₹15k payout -> ₹2k advance recovery -> ₹10k remaining & concurrent payout protection verified in `verify-batch3.mjs`; owner TOTP enrolment pending).

## 2. Company Expenses, Recurring Schedules & Budgets (`/admin/finance/expenses`, `src/lib/data/expenses.ts`)
- **Capabilities:** Expense creation with `<DynamicCustomFields />`, category/vendor/division (`WEB_DEV`, `DIGITAL_MKT`, `SHARED` 60/40 allocation), **Settle** payment button (`settleExpensePayment`) for `INCURRED_UNPAID`/`PART_PAID` rows, private `expense-receipts` upload/download (`/api/admin/expenses/receipt`), reversals, `RecurringSchedulesPanel` (backed by `recurring_expense_schedules`, `recurring_expense_job_runs`, and `process_due_recurring_expenses`), and **`ExpenseBudgetsPanel`** (Create/Edit/Delete budgets, period & division filters, Budget vs Actual, Remaining, Variance, `OVER BUDGET` indicator).
- **Status:** **IMPLEMENTED** (Local; 60/40 shared expense reconciliation and ₹20k under/over budget variance verified in `verify-batch3.mjs`).

## 3. Referrals & Client Ad Spend (`/admin/management/referrals`, `/admin/management/client-spend`)
- **Referrals:** `FIRST_ORDER`, `RECURRING`, `CAPPED` policies, `referral_commissions` ledger with unique `idx_referral_commissions_unique_payment_event`, atomic `record_referral_payout_atomic` (concurrent payout guard), and automatic `REVERSAL_ADJUSTMENT` on refunds.
- **Client Ad Spend:** Model A (`PASS_THROUGH_FUND` deposits & spend — blocks spend exceeding available client fund balance) vs Model B (`RECOVERABLE_POST_PAY` agency-funded spend, duplicate-rebill guard in `markSpendReBilled`, and atomic `record_recoverable_reimbursement_atomic` preventing concurrent over-recovery).
- **Status:** **IMPLEMENTED** (Local; referral concurrency, ₹30k-₹20k=₹10k pass-through, and ₹20k-₹12k=₹8k recoverable concurrency verified in `verify-batch3.mjs`; interactive browser acceptance pending).

## 4. Acceptance Cases
| Test ID | Objective | Navigation & Action | Expected Result & Status |
|---|---|---|---|
| **PAYR-01** | Block unenrolled admin & enforce TOTP step-up | `/admin/finance/payroll` before TOTP enrolment -> then after TOTP | Blocked with `MFA_ENROLLMENT_REQUIRED` until enrolled; unlocks for 15m after TOTP. **IMPLEMENTED** |
| **EXP-01** | Recurring monthly expense execution | `/admin/finance/expenses` -> Create Recurring -> `Run Due Schedules` | Generates `EXP-...` with `INCURRED_UNPAID` (`paid_paise=0`). **IMPLEMENTED** (Local) |
| **CSP-01** | Client recoverable spend rebilling & reimbursement | `/admin/management/client-spend` -> Record -> Rebill -> Reimburse | Remaining recoverable reduces; P&L unaffected by pass-through funds. **IMPLEMENTED** |

---

## 5. Part 2 Client-Spend Receipt Attachments (`RUN-P2-001`, 2026-12-04)
- **Private Receipt Upload & Signed Retrieval:** `/api/admin/client-spend/receipt` (`POST` magic-byte upload to private `expense-receipts` bucket + `GET` 300s signed URL) wired into `/admin/management/client-spend` (both `PASS_THROUGH_FUND` and `RECOVERABLE_POST_PAY`) and Customer 360 (`src/app/admin/customers/[id]/page.tsx`) alongside external `receiptRef`. Verified in `verify-part2.mjs` (`P2-T08..P2-T10`).
