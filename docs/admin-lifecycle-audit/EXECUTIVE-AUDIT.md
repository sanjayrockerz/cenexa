# Cenexa Admin Lifecycle Audit — Executive Summary

Audit date: 2026-12-01  
Repository: `C:\Users\motis\Downloads\Cenexa`  
Branch: `master`  
HEAD: `d1b247f`

## Verdict

The real authenticated admin portal is **not operational**. It is a partially implemented demonstration workspace. The browser cannot render `/admin/login` because [`src/lib/auth/mfa.ts:9`](../../src/lib/auth/mfa.ts:9) exports a number from a `"use server"` module. Even after that runtime blocker is corrected, most business mutations route through client-bundled in-memory modules or a single-process JSON file rather than Supabase.

## Executive answers

| Question | Classification | Evidence |
|---|---|---|
| Is the authenticated portal operational? | **FAILED / BLOCKED BY INFRASTRUCTURE** | `/admin` redirects correctly, but `/admin/login` returns HTTP 500 with the invalid server-action export error. |
| Does customer onboarding work? | **PARTIALLY FUNCTIONAL** | Customer create/edit/archive functions exist, but fields are incomplete, codes are not atomic, browser persistence is not durable, and conversions are not idempotent. |
| Do worker creation and assignment work? | **PARTIALLY FUNCTIONAL** | Basic worker CRUD exists, but it is not a durable worker/payroll/access lifecycle and assignment history is absent. |
| Is one-time billing supported? | **PARTIALLY FUNCTIONAL / UNSAFE** | Invoice creation and integer calculations exist, but issue/payment semantics and immutable snapshots are incomplete. |
| Is recurring/SaaS/hybrid billing supported? | **MISSING** | No durable agreement/subscription model or scheduler exists. |
| Can invoices be issued and downloaded? | **PARTIALLY FUNCTIONAL / UNSAFE** | PDF generation exists, but the route has no authorization and the document contains hardcoded/fallback business data. |
| Does payment settlement work? | **PARTIALLY FUNCTIONAL / UNSAFE** | Payment records and balance updates exist, but no idempotency, locking, allocation integrity, overpayment prevention or reversal workflow exists. |
| Do all admin buttons work? | **NO** | Shared quick actions only set local demo state; export/filter/security/notification actions include UI-only or local-state behavior. |
| Are dashboard metrics real? | **NO — DEMO ONLY** | [`src/app/admin/page.tsx`](../../src/app/admin/page.tsx) and [`src/data/admin-mock-data.ts`](../../src/data/admin-mock-data.ts) supply mock metrics, transactions, inquiries and activity. |

## Critical confirmed defects

1. MFA server-module export prevents the admin login page from rendering.
2. Demo credentials and one-click demo login bypass real identity verification.
3. Middleware accepts any authenticated Supabase user without enforcing the admin profile role/status.
4. Client pages directly import data modules; browser mutations do not reliably persist to the JSON file or Supabase.
5. Invoice creation can mark an invoice paid without creating a payment transaction.
6. Invoice numbering and payment updates are not transactionally safe.
7. PDF download has no server-side admin authorization.
8. Inquiry GET exposes all inquiry records without authentication.
9. EMI, refunds, leads, inquiries, calendar, referrals and client spend are in-memory workflows.
10. Dashboard and reports contain hardcoded/mock financial values.
11. Migration role names and profile columns are inconsistent across phases.
12. Public website migrations seed unverified testimonials, including a Rickroll URL, contrary to the website requirements.

## Requirements sources

- [`Cenexa_Dashboard_Requirements.pdf`](<C:/Users/motis/Downloads/Cenexa_Dashboard_Requirements.pdf>) — authoritative admin, finance, access, CRM and lifecycle requirements.
- [`Cenexa_Systems_Website_Content_and_Requirements.docx`](<C:/Users/motis/Downloads/Cenexa_Systems_Website_Content_and_Requirements.docx>) — authoritative public content, form, careers, testimonial and anti-fabrication requirements.
- The user-supplied lifecycle requirements extend the PDF with agreement, ownership, recurring billing, settlement, payroll and action-level acceptance requirements.

## Verification evidence

- `curl /admin`: HTTP 307 to `/admin/login?redirect=%2Fadmin`.
- `curl /admin/login`: HTTP 500; `A "use server" file can only export async functions, found number.`
- `curl /api/auth/demo-login`: HTTP 303 and sets `cenexa_admin_demo_session`.
- `npm run build`: PASS.
- `npm run typecheck`: PASS after the build generated Next type files.
- `npm run lint`: FAIL — 3 errors and 92 warnings, all errors in [`src/lib/data/website-content.ts`](../../src/lib/data/website-content.ts).
- No production database mutation, external message, commit, push or deployment was performed.

## Recommended first phase

Start with **R0 — Infrastructure, authentication and real persistence**. Do not implement more financial features on top of the current client-side JSON/in-memory path. R0 must first establish a working authenticated browser path, server-only repositories, Supabase configuration, authorization and transaction boundaries.

