# Worktree ownership register

Baseline: `master` / `origin/master` at `e39ce93`; audit snapshot 2026-12-13 Asia/Kolkata. This register classifies the current unstaged worktree. It does not stage, move, reset, or discard files.

## A. CLADVISE-UI-FINAL

| File | Ownership / scope |
| --- | --- |
| `src/app/admin/calendar/page.tsx` | A — shared dialog, list filters/pagination/export; calendar remains until Stage B. |
| `src/app/admin/customers/[id]/page.tsx` | A — customer workspace and paged financial history. |
| `src/app/admin/customers/page.tsx` | A — customer list filters, pagination, export, dialog. |
| `src/app/admin/finance/advances/page.tsx` | A — existing advance list/form/filter/export presentation. B/P4 later removes new advance-order creation; no current removal here. |
| `src/app/admin/finance/credit-emi/page.tsx` | A/P1 — retained EMI read/settlement view; plan creation uses an idempotent RPC, and schedule/payment status now use guarded RPCs. Direct table writes are disabled by P1 migration. |
| `src/app/admin/finance/expenses/page.tsx` | A + B — A list/dialog/filter/export; B expense budget/variance and recurring-creation UI retirement, customer filter. These scopes share one page and must be reviewed as mixed. |
| `src/app/admin/finance/invoices/page.tsx` | A — invoice list filters/pagination/export. |
| `src/app/admin/finance/payments/page.tsx` | A — payment list filters/pagination/export and dialog. |
| `src/app/admin/finance/payroll/page.tsx` | A — payroll list/forms/filters/export. |
| `src/app/admin/finance/refunds/page.tsx` | A/P1 — refund list/forms/filters/export; persistent request key supports safe retries through idempotent RPC. |
| `src/app/admin/finance/reports/page.tsx` | A/E — existing report filters/export integration; summary and export parity remains open. |
| `src/app/admin/inquiries/page.tsx` | A — inquiry filters/pagination/export. |
| `src/app/admin/page.tsx` | A — dashboard financial summary/display adjustments; cross-report reconciliation remains open. |
| `src/app/admin/leads/page.tsx` | A/P1 — list filters/dialog/export; conversion visibly paused and blocked server-side until P3 retirement. |
| `src/app/admin/management/internships/page.tsx` | A — current application UI, filters/forms/export; B later simplifies statuses. |
| `src/app/admin/management/referrals/page.tsx` | A — referral list/forms/filter/export. |
| `src/app/admin/management/workers/page.tsx` | A — worker list/forms/filter/export. |
| `src/app/admin/projects/[id]/page.tsx` | A/P1 — project workspace; assignment removal collects reason; `updateProject` has no current page callsite. |
| `src/app/admin/projects/page.tsx` | A/P1 — project list/forms/filter/export; project-create idempotency already calls atomic RPC, update safety remains open. |
| `src/app/admin/services/page.tsx` | A — keep current catalogue stable with shared filters/forms/export; B/P3 later retires module. |
| `src/app/admin/system/audit-logs/page.tsx` | A — actual audit event list/filter/export presentation. |
| `src/app/admin/system/notifications/page.tsx` | A — sound preference UI; authoritative notification filtering remains open. |
| `src/app/admin/website/reels/page.tsx` | A — shared dialog/form updates. |
| `src/app/admin/website/reviews/page.tsx` | A — shared content form updates; review-image management remains. |
| `src/app/admin/website/testimonials/page.tsx` | A — shared dialog/form updates. |
| `src/app/api/admin/refunds/[id]/pdf/route.ts` | A — refuses cancelled refund voucher PDF requests. |
| `src/components/admin/admin-dialog.tsx` | A — shared accessible responsive dialog primitive; actual forms still need browser verification. |
| `src/components/admin/admin-filter-toolbar.tsx` | A/E — shared filter controls including optional customer filter. |
| `src/components/admin/admin-shell.tsx` | A/E — shared shell styling integration. |
| `src/app/admin/admin-workspace.css` | A/E — shared admin/dialog tokens and layout. |
| `src/app/admin/layout.tsx` | A/E — shared workspace style integration. |
| `src/lib/admin-controls/csv.ts` | A/E — formula-safe CSV and numeric-cell handling. |
| `src/lib/admin-controls/date-range.ts` | A/E — Asia/Kolkata date validation/range helpers. |
| `src/components/admin/report-export-controls.tsx` | A/E — shared CSV/XLSX controls. |
| `src/lib/admin-controls/report-export.ts` | A/E — real XLSX generation and CSV/XLSX selection. |
| `src/lib/admin-controls/referral-monthly.ts` | A — referral monthly display logic without fabricated unpaid debt. |
| `src/lib/admin-controls/refund-status.ts` | A — processed/cancelled refund semantics for calculations. |
| `src/lib/data/advances.ts` | A/E — server-paged advance queries/export. Existing atomic advance RPCs are used; Urban record status is not established. |
| `src/lib/data/audit.ts` | A — actual event-backed audit log query. |
| `src/lib/data/calendar.ts` | A — server-side calendar search/filter/page/export. |
| `src/lib/data/customers.ts` | A — server-side customer query and customer code compatibility. |
| `src/lib/data/dashboard-metrics.ts` | A — financial dashboard calculation corrections; full scope reconciliation still needed. |
| `src/lib/data/detailed-reports.ts` | A/E — existing report calculations/export support; matching filter parity is open. |
| `src/lib/data/expenses.ts` | A + B/E — server-side expense list/customer/export changes; recurring scheduler remains for historical obligations. Mixed scope. |
| `src/lib/data/inquiries.ts` | A — server-side inquiry query/filter/page/export. |
| `src/lib/data/internships.ts` | A — server-side application query/filter/page/export. |
| `src/lib/data/invoices.ts` | A — invoice list/export changes; invoice issuance currently uses existing atomic RPC. |
| `src/lib/data/leads.ts` | A/P1 — server-side list/filter/export; lead conversion is explicitly blocked before writes until P3 retirement. |
| `src/lib/data/payments.ts` | A — server-side payment filtering/page/export; payment write uses existing atomic RPC. |
| `src/lib/data/payroll.ts` | A — server-side payroll filtering/page/export; payout write uses existing atomic RPC. |
| `src/lib/data/projects.ts` | A/P1 — server list/export; status, manager, milestone, assignment and project edits call transactional RPCs; general edit function currently has no page callsite. |
| `src/lib/data/referrals.ts` | A — server-side referral query/export and monthly calculations; payout uses existing RPC. |
| `src/lib/data/refunds.ts` | A/P1 — paged refund queries; invoice and advance refund creation use actor-scoped idempotent RPCs and preserve the request key for retries. |
| `src/lib/data/credit-emi.ts` | A/P1 — plan creation is idempotent; paid status and schedule changes use actor-checked RPCs; a partial collection cannot settle a full instalment; EMI refunds fail closed until audited adjustment exists. |
| `src/lib/data/services.ts` | A — stable service list/filter/export pending B retirement. |
| `src/lib/data/workers.ts` | A — server-side worker list/filter/page/export. |
| `src/types/admin.ts` | A — shared admin types for search/filter/page list models. |
| `tests/cladvise02-shared-controls.test.mjs` | A — source contract and shared-control regression coverage. |
| `tests/referral-monthly.test.cjs` | A — monthly referral calculation regression tests. |
| `tests/refund-pdf-status.test.cjs` | A — cancelled refund PDF access regression test. |
| `tests/refund-status.test.cjs` | A — refund summary semantics tests. |
| `tests/report-export.test.cjs` | A/E — XLSX/CSV content and numeric safety tests. |

## B. FINAL-01 changes already present locally

| File | Ownership / scope |
| --- | --- |
| `src/components/admin/admin-sidebar.tsx` | B + E — settings and website-settings active links removed; shared nav imports adjusted. Other scheduled modules remain. |
| `src/app/admin/system/settings/page.tsx` | B — route redirects to `/admin`; security/config data layer was not deleted. |
| `src/app/admin/website/settings/page.tsx` | B — route redirects to `/admin/website/reviews`; content-management logic remains elsewhere. |
| `src/app/admin/finance/expenses/page.tsx` | B mixed hunk — budget/variance and ordinary recurring creation controls removed; retains recurring processing/history logic. |
| `src/lib/data/expenses.ts` | B mixed dependency — preserves scheduler/history; expense server filtering/customer export changes are A/shared. |
| `src/app/admin/finance/reports/page.tsx` | B + A — removal of `EXPENSES_BUDGET` report choice mixed with existing A report/export changes. |
| `src/components/admin/reports/section83-report-explorer.tsx` | B — removes the budget report selector; report/history data is not deleted. |
| `src/components/admin/reports/section83-report-explorer.tsx` | B — removes the budget report selector; data/history not deleted. |

No other scheduled modules have been removed. P1 migration and rollback-only SQL tests are now classified under the P1 additions above; no migration was applied to production or FINAL-01 schema.

## C. Deferred invoice PDF work

| File | Ownership / scope |
| --- | --- |
| `src/lib/pdf/invoice-pdf.ts` | C — pre-existing local owner work; do not stage or alter in P0/P1. The supplied invoice design remains deferred to P4. |

## D. Unrelated owner/local assets and runtime data

| Path | Ownership / scope |
| --- | --- |
| `public/cust and bill/` | D — preserve owner-provided assets; no P0/P1 modifications. |
| `tmp/milestone-pg/` | D — untracked PostgreSQL physical data directory. Recorded port 56419 refuses connection. Preserve and do not start, modify or inspect table data without establishing provenance. |
| `tmp/pdfs/` | D — local PDF samples/scripts; preserve and do not treat as released customer documents. |
| `tsconfig.json` | D — pre-existing local change; not needed for P0/P1, keep out of commits unless separately reviewed. |

## E. Shared dependencies

| File | Ownership / scope |
| --- | --- |
| `package.json` | E — adds `fflate` for actual XLSX archive generation; dependency is used by `src/lib/admin-controls/report-export.ts`. |
| `package-lock.json` | E — lockfile update for `fflate`; tied to export integration. |

## F. Audit documentation

| File | Ownership / scope |
| --- | --- |
| `docs/CLADVISE-UI-FINAL-FINAL01-AUDIT.md` | F — previous findings and staged plan; update status after P0/P1. |
| `docs/final-execution/WORKTREE-OWNERSHIP.md` | F — this exact file-level ownership register. |
| `docs/final-execution/MASTER-REGISTER.md` | F — package status/acceptance register. |
| `artifacts/dialog-check/` | F — generic shared-dialog screenshots, not actual-form verification evidence. |
| `artifacts/cladvise-ui-final-checklist.md` | F — historical incomplete-work checklist; keep evidence caveat. |

## Scope separation notes

1. `finance/expenses/page.tsx` and `lib/data/expenses.ts` combine Stage A filtering/forms with FINAL-01 retirement/customer-filter requirements. They are inseparable at whole-file granularity; stage by reviewed hunks and dependency-aware commits.
2. `finance/reports/page.tsx` combines Stage A report controls/export and FINAL-01 budget-report removal.
3. Sidebar changes combine shared navigation presentation with FINAL-01 Settings retirement.
4. `projects/[id]/page.tsx` and `lib/data/projects.ts` combine Stage A workspace/query work with P1 transaction integrity.
5. `finance/credit-emi/page.tsx` and `lib/data/credit-emi.ts` are retained in Stage A for safe existing behavior, then intentionally redesigned in P4. P1 integrity work must be forward-compatible with that transition.
6. Export dependency files and shared toolbar/writer are shared Stage A functionality; preserve them through FINAL-01.

This register is based on actual current paths/diff ownership; no file has been staged or committed.

## P1 transaction-safety additions

| File | Ownership / scope |
| --- | --- |
| `supabase/migrations/20261214000001_p1_atomic_financial_writes.sql` | P1 — additive, forward-only idempotency tables/RPCs, guarded project mutations, legacy refund RPC revoke, read-only refund/EMI RLS, and authorized EMI schedule/settlement updates. Not yet applied to production. |
| `src/types/database.types.ts` | P1 — typed signatures for atomic refund, EMI and project database functions. |
| `src/lib/admin-controls/request-key.ts` | A/P1 — persistent browser request keys for uncertain refund and EMI plan retries. |
| `tests/p1-transaction-safety.sql` | P1 — synthetic rollback-only SQL regression suite; run only against disposable PostgreSQL. |
