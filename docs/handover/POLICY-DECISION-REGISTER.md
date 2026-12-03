# Cenexa Systems — Policy Decision Register & Company Configuration Status (Group 10)

## 1. Company Configuration Status (G10.1)

The company profile module (`/admin/system/settings` → `agency_settings` table) supports all required fields: legal business name, display name, logo, address, phone, email, GST registration toggle, GSTIN, bank name/account/IFSC, UPI ID, invoice numbering prefix/series, default payment terms, invoice notes/terms, currency (`INR`), timezone (`Asia/Kolkata`), business divisions (`WEB_DEV`, `DIGITAL_MKT`), and service catalogue (`/admin/services`).

**Unresolved Client Inputs (Not Invented):**
- Official registered **GSTIN** (if GST-registered) and **Legal Entity Name**
- Official corporate **Bank Account Number / IFSC / UPI ID** for invoice payment instructions
- Official **Invoice Numbering Series** start sequence & fiscal-year reset preference

---

## 2. Policy Decision Register (G10.2)

| Policy Area | Implemented System Behavior | Classification | Notes / Owner Action |
|---|---|---|---|
| **Exclusive Admin Access** | Only `cenexasystems@gmail.com` (`SUPER_ADMIN`, `is_active=true`) is permitted. | **Approved & Enforced** | Enforced in `src/lib/auth/constants.ts`, `actions.ts`, `verify-admin-api.ts`, and Supabase RLS. |
| **Restricted Worker Login Portal (Sections 2.2 & 12)** | Original specification requires admin-created worker logins mapped to `worker_code`, scoped to assigned leads/meetings/tasks (and optional own compensation), with editable role permissions & login/failed-attempt history. Not yet enabled in production (`cenexasystems@gmail.com` is the sole `SUPER_ADMIN`). | **Pending Scope Confirmation** | **Architecture Plan Ready:** Add `worker_auth_accounts` (`auth_user_id` ↔ `worker_id`), `WORKER` role RLS policies, `/worker` portal, and audit-logged permission toggles without granting `SUPER_ADMIN` or company-wide finance access. Confirm whether to build for this release or formally defer. |
| **Public Sign-Up** | UI has no sign-up route; Supabase Auth `/auth/v1/settings` currently reports `disable_signup: false`. | **Owner Config Required** | Owner must toggle **Disable Sign-ups** to ON in Supabase Dashboard → Authentication → Settings. |
| **Confidential Access Duration** | 15-minute HMAC-SHA256 signed step-up window (`CONFIDENTIAL_WINDOW_MS = 15 * 60 * 1000`). | **Approved & Implemented** | Automatic relocking after 15 minutes or logout. |
| **MFA / OTP Delivery Method** | TOTP Authenticator App (QR enrolment) via Supabase Auth MFA (`/admin/system/security`). | **Approved & Implemented** | Owner must complete initial QR enrolment (`mfa_enabled=false` currently). |
| **Advance Revenue Recognition** | Booking advances are held as customer liability (`advance_orders`) and only settle receivables when explicitly allocated (`allocate_advance_to_invoice_atomic`). | **Approved & Implemented** | Prevents premature revenue inflation. |
| **Unpaid Invoice Cancellation** | `cancel_invoice_atomic` marks unpaid `PENDING`/`DRAFT` invoices `CANCELLED`, releases linked billing occurrences, and creates **zero** fictitious refunds. | **Approved & Implemented** | Verified in `verify-groups-2-8-deep.mjs`. |
| **Refund Authorization** | `process_refund_atomic` requires an existing payment relationship, prevents over-refunding, and adjusts referral/analytics figures. | **Approved & Implemented** | Verified in `verify-groups-1-4.mjs`. |
| **EMI Charge & Settlement** | Exact paise rounding places remainder on final instalment; down payment & instalments tracked separately; consolidated documents do not double-count revenue/tax. | **Approved & Implemented** | Verified in `verify-checkpoints-2-6.mjs`. |
| **EMI Late Fees** | Overdue instalments are flagged `OVERDUE`; automatic penalty interest is **disabled** unless explicitly configured by owner. | **Configurable / Deferred** | Prevents unapproved statutory/contractual penalties. |
| **Attendance-Linked Compensation** | Not auto-deducted; compensation is strictly effective-dated configured salary + project pay + explicitly approved incentives. | **Approved & Implemented** | No invented attendance deduction rules. |
| **Referral Commission Scope** | Supports `FIRST_ORDER`, `RECURRING`, `CAPPED`, fixed & percentage policies; unique index prevents duplicate accrual per payment; refunds reverse accruals. | **Approved & Implemented** | Verified in `verify-checkpoints-2-6.mjs`. |
| **Client Ad Funds & Recoverables** | Model A (client-held deposit) & Model B (agency-funded recoverable) separated from agency revenue until rebilled. | **Approved & Implemented** | Verified in `verify-groups-5-6.mjs`. |
| **Applicable Tax Treatment** | GST toggle (`INTRA_STATE` CGST+SGST / `INTER_STATE` IGST) configurable per invoice; defaults to explicit selection rather than forced tax. | **Configurable** | Owner confirms GST applicability per client/country. |
| **Scheduled Billing Policy** | Vercel Cron runs daily (`0 1 * * *` Hobby-compatible) calling `/api/internal/billing/scheduler` with `CRON_SECRET`, generating billing occurrences ready for review/invoicing. | **Approved & Implemented** | Unattended auto-issuance of official tax invoices is avoided; occurrences are queued cleanly. |
| **External Google Form / Calendar Sync** | Internal recruitment (`/admin/management/internships`) & calendar (`/admin/calendar`) workflows are fully operational in Supabase; external Google Form webhook/OAuth sync is not connected without client form credentials. | **External Dependency** | Client supplies Google Form URL / Apps Script webhook if external sync is desired. |
