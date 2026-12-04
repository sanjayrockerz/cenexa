# 02 — Customer & Worker Onboarding

## 1. Company Configuration (`/admin/system/settings`, `/admin/services`)
- **Fields:** Legal/company name, GSTIN, address, phone, email, bank name/account/IFSC, UPI ID, invoice prefix/series, reminder lead days, popup/sound alarm toggles, snooze duration, `CustomFieldsManager` (`src/components/admin/settings/custom-fields-manager.tsx`), and `<DynamicCustomFields />` (`src/components/admin/custom-fields/dynamic-custom-fields.tsx`) integrated across Customers, Workers, Expenses, Leads, and Billing (`/admin/finance/invoices/new`).
- **Status:** **IMPLEMENTED** (Local; official business credentials are **POLICY PENDING** / owner input; interactive owner browser acceptance pending).

## 2. Customer Onboarding (`/admin/customers`, `/admin/customers/[id]`, `/admin/management/ownership`)
- **Paths:** Direct creation (`createCustomer`), Inquiry conversion (`convertInquiryToCustomer`), Lead conversion (`convertLeadToCustomer`).
- **Capabilities:** Auto-generated `CUS-XXXX` code, contact/billing details, referral partner link, Acquisition Owner / Account Manager / Sales Rep assignment, `reassign_customer_responsibility` RPC with `customer_responsibility_history`, Archive/Restore (`ARCHIVED`/`ACTIVE`), and Customer 360 workspace.
- **Status:** **IMPLEMENTED** (RPCs & DB CRUD verified; interactive owner browser acceptance pending).

## 3. Worker Onboarding & Restricted Portal (`/admin/management/workers`, `/worker`, `/worker/login`)
- **Worker Business Records:** `createWorker`, `updateWorker`, `deactivate_worker` RPC (blocks if active customers/projects/agreements exist), reactivation.
- **Compensation & Payouts:** Effective-dated `worker_compensation_configs` + bank/UPI details strictly gated by `requireMfaStepUpIfEnrolled()` (`MFA_ENROLLMENT_REQUIRED` / `MFA_STEP_UP_REQUIRED`).
- **Restricted Worker Accounts (Local, Uncommitted):** `WorkerAccountsPanel` provisions `worker_accounts` (`auth_user_id` ↔ `worker_id` ↔ `worker_code`), permission toggles, activate/deactivate, password reset, and `worker_login_events`.
- **Status:** **IMPLEMENTED** (RLS isolation & deactivation verified in `verify-original-spec-closure.mjs`; not yet deployed to Vercel).

## 4. Acceptance Cases
| Test ID | Objective | Navigation & Action | Expected Result & Status |
|---|---|---|---|
| **ONB-01** | Configure company profile & services | `/admin/system/settings` -> Save; `/admin/services` -> Create | `agency_settings` & `services` persisted. **IMPLEMENTED** |
| **ONB-02** | Onboard customer + assign ownership | `/admin/customers` -> Create Customer -> Save | `CUS-0001` generated; ownership saved. **IMPLEMENTED** |
| **ONB-03** | Reassign ownership & verify history | `/admin/management/ownership` -> Reassign | `customer_responsibility_history` row inserted. **IMPLEMENTED** |
| **ONB-04** | Provision worker login & verify isolation | `/admin/management/workers` -> Create Worker Login -> Sign in `/worker/login` | Worker sees only assigned work; 0 access to `/admin` or invoices. **IMPLEMENTED** (Local) |

---

## 5. Part 2 Private Custom `FILE` Storage (`RUN-P2-001`, 2026-12-04)
- **Migration `20261204000007_part2_private_attachments.sql`:** Private `custom-field-attachments` bucket (`public = false`) + `private_attachments` table with admin-only RLS.
- **Validation & Association:** `src/lib/storage/file-validation.ts` enforces magic-byte signatures (`%PDF-`, JPEG, PNG, WEBP) and size caps; `/api/admin/attachments/custom-field` (`POST` + 300s `GET` signed URL) and `saveCustomFieldValues` bind pending uploads to the exact `(targetModule, fieldDefinitionId, recordId)` and preserve historical `REPLACED` attachments across all 5 forms (`CUSTOMER`, `WORKER`, `EXPENSE`, `LEAD`, `BILLING`). Verified in `verify-part2.mjs` (`P2-T01..P2-T07`).
