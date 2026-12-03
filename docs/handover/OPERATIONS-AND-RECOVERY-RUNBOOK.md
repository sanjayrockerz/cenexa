# Cenexa Systems — Operations, Backup, Recovery & Release Runbook (Group 9)

## 1. Environment & Infrastructure Summary
- **Application Host:** Vercel (`cenexa-digital-studio.vercel.app`, Hobby plan)
- **Database, Auth & Storage:** Supabase (`ikchhmobasrcgtwmzdcq`, `ap-northeast-1` Session Pooler `aws-0-ap-northeast-1.pooler.supabase.com:5432`)
- **Cron Scheduler:** `vercel.json` → `0 1 * * *` (daily UTC 01:00) → `GET /api/internal/billing/scheduler` authenticated via `Authorization: Bearer <CRON_SECRET>`.
- **Client/Server Secret Separation:** Verified via `src/` scan — `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, and `CRON_SECRET` are strictly server-only; zero `NEXT_PUBLIC_*` exposure.

---

## 2. Backup & Recovery Procedures (G9.5)

> **Distinction:** Procedures below are documented operational runbooks. Point-in-time recovery (PITR) availability depends on the active Supabase project tier; logical `pg_dump` / migration replay is verified via Session Pooler.

### 2.1 Logical Database Backup & Restore
- **Backup:** Run `pg_dump` against the Supabase Session Pooler connection string (using `SUPABASE_DB_URL` from secure vault) on a scheduled cadence or before major releases.
- **Restore (Isolated/Target):** Never restore directly over production without halting writes. Restore into an isolated target database using `psql` / `pg_restore`, verify row counts (`admin_profiles`, `workers`, `customers`, `invoices`, `payments`), and re-apply `supabase db push` if needed.

### 2.2 Migration Recovery
- All schema changes live in `supabase/migrations/` (`19` forward-only SQL migrations).
- Never rewrite applied migration history (`supabase_migrations.schema_migrations`). Any fix must be a new forward-only migration verified with `npx supabase db push --db-url ...`.

### 2.3 Storage Bucket Recovery
- Private bucket: `expense-receipts` (accessed exclusively via authenticated `/api/admin/expenses/receipt`).
- Public media buckets: `testimonials` (video upload via authenticated `/api/admin/upload-video`), portfolio/reels assets.
- Back up bucket objects via Supabase Storage API or `supabase storage` sync before bulk media operations.

### 2.4 Application Deployment Rollback
- In Vercel Dashboard → Project `cenexa-digital-studio` → Deployments, select the last verified production deployment (e.g., `dpl_jt5pPBrsWSeM86DtbNk2vJ2fFUq1`) and click **Promote to Production**.

### 2.5 Secret Rotation
- **`CRON_SECRET`:** Generate a new 256-bit random hex/base64 secret, update Vercel Production env vars + `.env.local`, and redeploy so Vercel Cron uses the new token.
- **`SUPABASE_SERVICE_ROLE_KEY` / DB Password:** Rotate in Supabase Dashboard → Project Settings → API / Database, update Vercel Production env vars, and redeploy immediately.

### 2.6 Administrator Password & Lost Authenticator Recovery
- **Password Recovery:** Click **Forgot Password** on `/admin/login` (`cenexasystems@gmail.com`). Open the recovery email link (`/auth/callback` → `/admin/reset-password`) and set a new password.
- **Lost Authenticator (TOTP):** Owner can re-establish access via Supabase Dashboard → Authentication → Users → `cenexasystems@gmail.com` → MFA Factors (remove lost factor), then sign in and re-enrol a new TOTP QR code at `/admin/system/security`.

---

## 3. Runtime Monitoring & Visibility (G9.6)
- **Application & API Errors:** Vercel Runtime Logs capture HTTP 4xx/5xx responses and uncaught server exceptions without logging PII, DB passwords, or `CRON_SECRET`.
- **Database & Financial Audit Trail:** `audit_logs` table (`/admin/system/audit-logs`) records admin actions across invoices, payments, refunds, payroll, expenses, and security/MFA events.
- **Recurring Billing Execution History:** `billing_execution_jobs` table logs every scheduler run (`RUNNING`, `COMPLETED`, `FAILED`) with error details and retry eligibility.
- **Persistent Alerts:** `notification_states` + `/admin/system/notifications` surface overdue invoices, upcoming billing, and operational reminders.
