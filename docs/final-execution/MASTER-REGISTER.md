# Cenexa master implementation register

Baseline: `master` and `origin/master` at `e39ce93` on 2026-12-13 (Asia/Kolkata). Statuses distinguish code present from tested and deployed behavior. Update this register after each package; P0/P1 are the current authorized scope.

## P0 — Worktree stabilization

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| P0.1 Inventory/classify all current local modifications; preserve owner data | `docs/final-execution/WORKTREE-OWNERSHIP.md`; repository working tree | IMPLEMENTED — VERIFICATION PENDING | None | Exact path/change ownership; mixed files identified; no destructive cleanup; owner assets/PDF isolated | Ownership register predates the latest targeted filter, EMI, and test edits. No reset/restore used. Refresh the inventory before staging any commit. |
| P0.2 Reproducible current-snapshot baseline | package scripts: `package.json` | VERIFIED — LOCAL SOURCE | P0.1 | TypeScript, ESLint, production build and relevant tests report results for same worktree; build completes | Latest typecheck passed; non-browser suite 19/19 passed after the advance-summary helper; ESLint 0 errors/77 warnings; latest production build exit 0. Browser acceptance is limited by the protected admin login; no authenticated screen was claimed. |
| P0.3 Register remaining packages and criteria | `docs/final-execution/MASTER-REGISTER.md` | VERIFIED | P0.1 | Every package records source, requirement, status, dependencies, acceptance, evidence; maintained after package completion | Register updated with the P1 implementation and current verification/deployment limitations. |

## P1 — Financial transaction integrity

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| P1.1 Refund retry atomicity/idempotency/concurrency | `src/lib/data/refunds.ts:createRefund`, `createAdvanceRefund`; `supabase/migrations/20261214000001_p1_atomic_financial_writes.sql` | VERIFIED — LOCAL DISPOSABLE DB | Authorized production migration application | Same key returns same refund/voucher; no duplicate cash movement; balance/status/audit update atomically; retries after interrupted response recover | Sequential retry, payload mismatch, rollback injection, EMI-refund fail-closed guard, and two-session invoice-refund retry passed on disposable PostgreSQL. Legacy overload grants revoked; refund table is read-only to authenticated writes. Not connected Supabase evidence. |
| P1.2 EMI plan creation and retained schedule writes | `src/lib/data/credit-emi.ts`; same migration | VERIFIED — LOCAL DISPOSABLE DB | Authorized production migration application; P4 may replace standalone workflow | Creation, settlement marking and schedule amendments use guarded database RPCs; exact total reconciles; retries do not duplicate plans/payments | EMI replay/race and 30,000-paise schedule passed. Tests reject partial payment, accept exact payment, reject EMI refunds pending adjustment workflow, reject schedule edits after linked invoice, and audit valid amendments. Direct authenticated table writes are disabled. |
| P1.3 Project update/reassignment atomicity | `src/lib/data/projects.ts:updateProject`, status/manager/milestone/assignment operations; same migration | IMPLEMENTED — VERIFICATION PENDING | Authorized production migration application; actual edit UI callsite | Row-locked atomic updates, stale-version rejection, audited assignment reasons/history and rollback on failure | Disposable SQL tests cover stale version and assignment audit rollback. `updateProject` has no current page callsite, so general edit UI integration remains unverified. |
| P1.4 Lead conversion safety until P3 retirement | `src/lib/data/leads.ts:convertLeadToCustomer`; `src/app/admin/leads/page.tsx` | VERIFIED — SAFE BLOCK | P3 eventual removal | Unsafe conversion cannot mutate customer or lead records | Server function refuses conversion before writes; page communicates conversion is paused. |
| P1.5 Urban duplicate advance read-only investigation | `src/lib/data/advances.ts`; actual authorized production access unavailable | BLOCKED | Read-only access to actual records; separate approval for any production correction | Inspect both advance/payment records, allocations, invoices, referrals, alerts and reports; identify genuine receipt; reconcile without fictitious refund or deletion | No production query or mutation was made. Owner data under `tmp/milestone-pg` was preserved; exact live records remain unknown. |
| P1.6 Independent financial review | All P1 functions and forward-only migration | VERIFIED — NO HIGH FINDINGS | None | Review transaction boundaries, concurrency, actor authorization, recovery, paise arithmetic, constraints, migration compatibility and audit logs; resolve concrete findings | Independent reviewer confirmed the final EMI refund guard and legacy RPC revocation; no remaining high severity issue was found. Optional assertion strengthening was added to the test suite. |
| P1.7 Focused P1 verification | `tests/p1-transaction-safety.sql`; P1 migration | VERIFIED — LOCAL DISPOSABLE DB | Connected Supabase verification remains unavailable | Retry/concurrency, rollback, authorization, invalid schedule, audit, migration compatibility verified | Latest migration applied to the fresh full-chain disposable PostgreSQL schema; full suite passed including refund/EMI bypass assertions, partial/exact EMI payment, EMI refund rejection with unchanged invoice/schedule state, amendment snapshot guard, rollback and audit. Two-session refund and EMI creation retries passed. |

## P2 — Universal admin UI and controls

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| Universal forms, workspaces, server filters, summary/export parity, and responsive checks | `src/components/admin/admin-dialog.tsx`; admin pages; `src/lib/data/*`; `src/lib/admin-controls/*`; `docs/final-execution/TARGETED-ACCEPTANCE.md`; `docs/final-execution/ADMIN-UX-01-STATUS.md` | IMPLEMENTED — VERIFICATION PENDING | P0 release checkpoint; preserve Stage A code | Retained forms and list queries verified; summaries/exports use the full filtered set; responsive evidence and regressions | Latest typecheck/build and focused Node regression suite pass; full ESLint passes with 0 errors and 69 warnings. EMI list pagination now uses an exact-count database range query; its export reloads the entire matching dataset. Public browser tests are separate evidence. Admin login reports “Failed to fetch,” so authenticated screens remain unrendered. Other financial summary parity, full-dataset export review, and exact visual acceptance remain incomplete. |

## P3 — FINAL-01 scope reduction

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| Retire obsolete modules and recurring/budget controls; preserve historical records/config | `src/components/admin/admin-sidebar.tsx`; admin routes; `src/lib/data/*`; migrations if required | IMPLEMENTED — VERIFICATION PENDING | P2 checkpoint; route/dependency/schema inventory | No active obsolete navigation/workflow; old URLs handled; existing history, security, MFA, public content remain accessible | Services, Leads, Calendar, Settings, and Website Settings routes redirect; Services & Rates, Leads, and Calendar are absent from sidebar. Credit is not in the sidebar; the route presents EMI only. Advances has no visible standalone create entry; existing schedules/settlements remain. Remaining checks: all obsolete direct links and recurring job paths, runtime route checks. Historical tables are preserved. |

## P4 — Billing, invoices, EMI and notifications

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| Invoice-centered tax/advance billing, numbering, exact supplied PDF, invoice-driven EMI/advance, alarms | `src/app/admin/finance/invoices/new/page.tsx`; `src/lib/data/invoices.ts`; `src/lib/data/credit-emi.ts`; `src/lib/data/advances.ts`; `src/lib/data/alerts.ts`; PDF module | NOT IMPLEMENTED | P1 safe transaction primitives; policy on calendar-year versus FY rollover | Atomic issue and schedule; no duplicate obligation/receipt; exact paise reconciliation; authoritative alarms; approved PDF visually inspected without rewriting historic snapshots | Existing invoice atomic RPC exists; supplied format is deferred; numbering rollover policy is not settled; EMI creation and schedule edits are now transactional locally; the invoice-driven P4 workflow remains to be implemented. |

## P5 — FINAL-02 analytics and reporting

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| Analytics and reports | `src/app/admin/finance/reports/page.tsx`; `src/lib/data/detailed-reports.ts`; dashboard metrics | IMPLEMENTED — VERIFICATION PENDING | Consistent billing model | Accurate date/division metrics; actual grouped comparisons; report-specific exports and totals | Current production build passes. Source adds invoice activity, as-of receivables, refunds, expenses, collections trend and daily/weekly/monthly grouping. Authenticated Analytics rendering/data reconciliation is unavailable; previous-period comparisons, customer/project performance sections, and full report catalogue acceptance remain incomplete. |

## P6 — Performance and final acceptance

| Requirement | Actual source / artifact | Status | Dependency | Acceptance criteria | Verification evidence |
| --- | --- | --- | --- | --- | --- |
| Connected performance, end-to-end UI/financial regression, release and deployed revision confirmation | Admin application; Supabase; Vercel | BLOCKED | P0–P5; authorized isolated DB and authenticated browser session | Real representative flows, responsive screenshots, performance metrics, tests/build pass, safe commit/deploy and remote SHA verified | Owner confirmed no isolated Cenexa Supabase project. Admin authentication/MFA was not bypassed. P1 RPC migration has not been applied to production; code that depends on those RPCs cannot safely deploy yet. Local browser suites also require servers on ports 3000/3001. No connected financial test or production release is claimed. |

## Environment limitations

- No isolated Cenexa Supabase project is configured. Do not synthesize transactions in production.
- Owner data under `tmp/milestone-pg` was left untouched. P1 synthetic tests used a separate disposable native PostgreSQL cluster under `tmp/p1-postgres`.
- Browser automation host has previously been unavailable; no authenticated visual verification is claimed.
- Forward-only P1 migration `20261214000001_p1_atomic_financial_writes.sql` passed on a disposable local schema and full transactional regression suite. It has not been applied to production Supabase; deploying code that calls these RPCs is blocked until an authorized migration apply is available.
