# Cenexa Groups 1–3 Release Audit

Date: 2026-12-03

## Verified implementation

| Group | Check | Result | Evidence |
|---|---|---:|---|
| 1 | Supabase project connection and forward migration application | ✅ | Approved project has 12 migration-history rows; migrations `20261203000001` and `20261203000002` applied successfully. |
| 1 | Admin route authentication boundary | ✅ | Unauthenticated requests to `/admin`, agreements, and ownership return `307` to `/admin/login`; demo-login route returns `404`; scheduler returns `401` without `CRON_SECRET`. |
| 1 | Mock storage fallback removed | ✅ | Missing Supabase storage now returns an error; no synthetic signed URL is produced. |
| 1 | Owner-authenticated browser/MFA acceptance | ⚠️ | Not claimable here: no shared browser session or owner password/TOTP was provided. The test must be run with `cenexasystems@gmail.com` in an isolated/staging project. |
| 1 | Official Supabase type regeneration | ⚠️ | CLI generation was attempted but blocked because Docker Desktop is unavailable. `src/types/database.types.ts` was synchronized manually against the live catalog and typecheck passes; it is not represented as official CLI output. |
| 2 | Customer ownership reassignment and history | ✅ | Atomic `reassign_customer_responsibility` RPC, authenticated server action, ownership screen, and immutable history table/UI. |
| 2 | Worker deactivation/reassignment safety | ⚠️ | `deactivate_worker` rejects active customer, project, and agreement dependencies; workers UI surfaces the server error. Customer reassignment UI is complete, while project-manager/agreement-owner reassignment still needs dedicated screens. |
| 2 | Database-generated codes and conversion safety | ✅ | Customer/worker/service/project inserts use database defaults; fake `example.com` conversion fallbacks were removed. |
| 3 | Multi-component agreement model | ⚠️ | Backend supports arbitrary components and the UI supports a primary plus optional second component; a repeatable add/remove component editor is still needed for unrestricted authoring. |
| 3 | One-time and recurring scheduler behavior | ✅ | Processor now includes `ONE_TIME`, marks it `COMPLETED`, and remains idempotent on `(component_id, trigger_key)`. |
| 3 | Milestone billing | ⚠️ | Milestone occurrence RPC is live and idempotent; milestone selection/trigger UI is still needed for full browser acceptance. |
| 3 | Amendment and renewal flows | ✅ | Atomic `amend_commercial_agreement` and `renew_commercial_agreement` RPCs are live and auditable. |
| 3 | Concurrency/retry foundation | ✅ | `FOR UPDATE SKIP LOCKED`, execution-job records, unique occurrence keys, and failure recording are implemented. |
| 3 | Real scheduler deployment configuration | ✅ | Protected `/api/internal/billing/scheduler` route and Vercel 15-minute cron configuration are present. Deployment still requires `CRON_SECRET` to be configured. |
| 3 | Scenarios A–J against isolated data | ⚠️ | Not claimable against production: no isolated Supabase test project/records were supplied. No synthetic business records were inserted into the approved project. |

## Live database evidence

- PostgreSQL 17.12.
- 12 migration-history rows, including both new forward migrations.
- 46 public base tables after the new schema (the prior baseline was 38).
- Seven closure functions present: customer reassignment, project-manager reassignment, agreement-owner reassignment, worker deactivation, amendment, renewal, and scheduler processing.

## Local verification

- ✅ `cmd /c npm run typecheck`
- ✅ `cmd /c npm run lint` — 0 errors, 85 existing warnings
- ✅ `cmd /c npm run build`
- ✅ `git diff --check` — only normal CRLF conversion warnings
- ✅ unauthenticated HTTP acceptance against local dev server: protected admin routes redirect, deleted demo route is 404, scheduler is 401

## Remaining blockers to mark every checkbox ✅

1. Configure `CRON_SECRET` in the actual deployment and perform one authenticated scheduler smoke test.
2. Run official `supabase gen types typescript` in an environment with Docker Desktop, then compare the generated file to the manual catalog synchronization.
3. Use an isolated Supabase project with owner credentials/TOTP to run authenticated Group 1 browser acceptance.
4. Execute scenarios A–J with isolated fixture records, including two concurrent scheduler invocations and retry/failure assertions.
5. Add project-manager and agreement-owner reassignment screens, plus a repeatable charge-component editor and milestone trigger controls.

The production financial data path is fail-closed until those environment-only checks are completed.

## MFA verification addendum

- ✅ Enrolment uses the genuine Supabase Auth TOTP factor, QR payload, URI, and secret returned by `auth.mfa.enroll`.
- ✅ The manual setup secret is masked by default and only shown during the authenticated enrolment flow.
- ✅ `000000` remains a placeholder only; verification requires exactly six digits and delegates validation to Supabase `mfa.challenge`/`mfa.verify`.
- ✅ Duplicate verified-factor enrolment is rejected; stale unverified factors are cleaned before a new attempt.
- ✅ Factor identity/status is checked before challenge creation; invalid, expired, or already-verified enrolments return an error without enabling MFA.
- ✅ `admin_profiles.mfa_enabled` is updated only after successful Supabase verification.
- ✅ Step-up cookies are now HMAC-bound to the authenticated user and expire after 15 minutes; the security screen refreshes status every 30 seconds.
- ✅ Typecheck, lint, and production build pass after the MFA changes.
- ⚠️ A live read-only Supabase Auth settings check returned `disable_signup: false`. The UI now reports this truthfully as “Enabled — action required”; hosted Auth configuration must be changed in Supabase Dashboard/Management API before Group 1 can pass.
- ⚠️ Actual QR scan, TOTP code acceptance, unlock, and automatic relock require the authorized administrator’s authenticator session; they were not fabricated or simulated.
