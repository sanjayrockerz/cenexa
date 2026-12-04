# Cenexa Systems — Administrator Operating Manual (Group 10)

## 1. Access, Security & Initial Setup
1. **Login (`/admin/login`):** Sign in exclusively with `cenexasystems@gmail.com`. Any other email or unverified account is rejected.
2. **Password Recovery (`/admin/login` → Forgot Password):** Sends a Supabase recovery link to `cenexasystems@gmail.com`, routing through `/auth/callback` to `/admin/reset-password`.
3. **TOTP MFA Setup & Confidential Step-Up (`/admin/system/security`):**
   - Scan the QR code with Google Authenticator / 1Password / Authy and enter the 6-digit code to enrol TOTP.
   - Confidential Payroll, Bank, and UPI data unlocks for **15 minutes** per step-up verification and automatically relocks on expiry or logout.
4. **Initial Company Configuration (`/admin/system/settings`):** Enter your official Legal Name, GSTIN (if applicable), Bank Account, IFSC, UPI ID, Invoice Prefix, Default Payment Terms, and Invoice Notes before issuing production invoices.

---

## 2. Core Operations (Group 2 & Group 3)
- **Workers (`/admin/management/workers`):** Register team members, update roles, and deactivate eligible workers. Deactivation is safely blocked if the worker still owns active customers, projects, or agreements.
- **Service Catalogue (`/admin/services`):** Maintain approved services, default rates, and billing timelines.
- **Customers (`/admin/customers` & `/admin/customers/[id]`):** Onboard clients with distinct Acquisition Owner, Account Manager, and Sales Representative. Use `/admin/management/ownership` to reassign ownership with full audit history.
- **Projects (`/admin/projects` & `/admin/projects/[id]`):** Create projects, assign Project Manager and execution workers, manage milestones, and trigger milestone billing occurrences.
- **Commercial Agreements (`/admin/commercial/agreements`):** Create One-Time, SaaS (Weekly/Monthly/Yearly), or Hybrid agreements with multiple independent charge components. Pause, resume, amend (creates new effective-dated version while preserving history), renew, or cancel agreements.

---

## 3. Billing, Payments & Financial Management (Group 4)
- **Invoices (`/admin/finance/invoices` & `/admin/finance/invoices/new`):**
  - Search & autofill customer, optionally import a Project, Agreement, or due Billing Occurrence.
  - Configure line items, quantities, rates, per-line service `Start Date` / `End Date`, per-line discounts (`NONE`, `FLAT_RUPEE`, `PERCENTAGE`), invoice-level discounts, and GST (`INTRA_STATE` CGST+SGST or `INTER_STATE` IGST).
  - Save as **Draft** (re-editable via `Edit Draft` -> `/admin/finance/invoices/new?draftId=...`), preview, **Issue** (`PENDING`), optionally record confirmed inline **Split Payments** on issuance, duplicate into a new draft, filter by payment mode/customer/date/amount/GST, export filtered CSV / Print, or download the multi-page **PDF** (`/api/admin/invoices/[id]/pdf`).
  - Unpaid `DRAFT`/`PENDING` invoices can be cancelled cleanly without creating fictitious refunds; linked billing occurrences are released.
- **Payments (`/admin/finance/payments`):** Record full or split payments against invoices with idempotency protection.
- **Booking Advances (`/admin/finance/advances`):** Record customer advances, edit order value & `PENDING` instalments via **Edit Order / Schedule** (preserving `PAID` instalments with mandatory audit reason), and allocate them to issued invoices without double-counting revenue.
- **Credit & EMI (`/admin/finance/credit-emi`):** Track credit receivables, partial settlements, and EMI plans (down payment + exact-rounded monthly instalments), **Amend Schedule** on unpaid instalments, or **Early Settle** remaining instalments.
- **Refunds (`/admin/finance/refunds`):** Process full or partial refunds linked to original payments.

---

## 4. Payroll, Expenses, Referrals & Client Funds (Group 5)
- **Payroll (`/admin/finance/payroll`):** Requires active MFA step-up. Configure effective-dated compensation, accrue monthly/project earnings, record payouts, and issue/recover worker advances.
- **Expenses (`/admin/finance/expenses`):** Log division or project-linked expenses, allocate shared expenses, and upload private receipts (stored in `expense-receipts` and served only via authenticated `/api/admin/expenses/receipt`).
- **Referrals (`/admin/management/referrals`):** Configure `FIRST_ORDER`, `RECURRING`, or `CAPPED` policies, accrue commissions on realized payments, record payouts, and automatically reverse on refunds.
- **Client Ad Funds (`/admin/management/client-spend`):** Track Model A (client-held deposits) and Model B (agency-funded recoverable spend), attach receipt/bill files (PDF/JPEG/PNG/WEBP via private `expense-receipts` storage, viewable in Client Spend & Customer 360), rebill to invoices, and reconcile reimbursements.
- **Private Custom `FILE` Fields (`/admin/system/settings` + 5 Forms):** Configure `FILE` custom fields for Customers, Workers, Expenses, Leads, or Billing; uploads are magic-byte validated and stored in private `custom-field-attachments` (`private_attachments` table) with short-lived signed URL viewing.
- **Public & Admin Internship Resumes (`/careers` & `/admin/management/internships`):** Public `/careers` applicants upload PDF resumes via `/api/public/internships` into private `internship-resumes`; admins review and download via short-lived signed URLs.

---

## 5. CRM, Recruitment, Website Content & Reports (Groups 6 & 7)
- **CRM (`/admin/leads`, `/admin/inquiries`, `/admin/calendar`):** Manage pipeline stages, convert inquiries/leads to customers (duplicate-safe), and schedule client meetings/shoots.
- **Recruitment (`/admin/management/internships`):** Review applicants, access private resumes, update status, and record interview notes.
- **Notifications (`/admin/system/notifications`):** Acknowledge, snooze, or resolve persistent business alerts.
- **Website Content (`/admin/website/reels`, `reviews`, `testimonials`, `settings`):** Manage the 3 homepage Instagram Reels (edit/reorder/visibility), Google Reviews, and Video Testimonials (authenticated upload to Supabase Storage).
- **Reports & Audit Logs (`/admin/finance/reports`, `/admin/system/audit-logs`):** View reconciled P&L, cash movement, and division filters; export formula-safe CSVs; inspect full audit trail.

---

## 6. Troubleshooting
- **401 Unauthorized on PDF / Receipt / Video Upload:** Session expired or not signed in as `cenexasystems@gmail.com`. Re-authenticate at `/admin/login`.
- **Payroll Locked:** 15-minute MFA step-up window expired. Re-verify your TOTP code in the prompt or `/admin/system/security`.
- **Worker Deactivation Blocked:** Reassign active customers (`/admin/management/ownership`), projects (`/admin/projects/[id]`), or agreements (`/admin/commercial/agreements`) first.
