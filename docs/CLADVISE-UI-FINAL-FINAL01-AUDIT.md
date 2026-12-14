# Cenexa CLADVISE-UI-FINAL + FINAL-01 audit

Audit date: 2026-12-13 (Asia/Kolkata)

## Scope and evidence

This audit inspects the current `master` worktree at `e39ce93` and the local diff. It does not certify the production database, an authenticated browser session, a production build from this exact worktree, or a Vercel deployment.

Current branch and remote both point to `e39ce93`. There are 58 tracked files modified and 13 untracked paths. The local changes have not been committed, pushed, or deployed. There are unrelated pre-existing local changes in `src/lib/pdf/invoice-pdf.ts`, `tsconfig.json`, `public/cust and bill/`, `tmp/`, and parts of `artifacts/`; preserve and keep them out of task commits unless separately reviewed.

Evidence run for this audit:

- `npm run typecheck`: passed on the current worktree.
- Focused Node tests: 8 passed, 0 failed (shared controls, report export, refund status/PDF guard, monthly referral calculations).
- `npm run lint`: 0 errors, 80 warnings. Warnings include missing hook dependencies and unused imports/variables; they are not visual or functional acceptance evidence.
- `git diff --check`: passed; Git emitted line-ending conversion warnings.
- Fresh `npm run build` on the exact current snapshot completed successfully (Next.js 15.5.23, exit 0; route generation completed).
- Shared dialog screenshots exist at `artifacts/dialog-check/{desktop,tablet,mobile}.png`; they render a generic sanitized dialog, not the actual requested business forms.
- Browser automation previously failed because its host was unavailable. No authenticated admin UI screenshots or browser interaction checks exist.
- The owner confirmed there is no isolated Supabase project. No synthetic financial writes were made to production. Connected write lifecycle and real-record reconciliation remain unverified.

## Stage A — CLADVISE-UI-FINAL status

| Area | Current state | Evidence gap / remaining work |
| --- | --- | --- |
| UIF-01 shared dialogs and forms | **Implemented locally, partial.** `AdminDialog` is used in customer, service, worker, project, expense, payment, advance, payroll, refund, referral, internship, credit/EMI, calendar, lead, and website content flows. Sticky header/body/footer and pending-submit close guards are present. | Invoice creation is a separate route and is not using this dialog. Several edit/correction/payout forms remain unconverted. Only a generic dialog screenshot exists. Actual customer/referral onboarding, worker, invoice, expense, payment, contractor/referral payout, refund forms have not been rendered and exercised at desktop/tablet/mobile. Inline validation and full-clear numeric behavior still need per-form verification. |
| UIF-02 search/filter/pagination/export | **Incomplete.** Server-query and pagination changes exist across customers, projects, services, workers, inquiries, payments, expenses, invoices, refunds, advances, payroll, referrals, internships, calendar, leads, and audit logs. Shared toolbar is adopted by 16 list pages; XLSX/CSV integrations exist on many lists. | Notifications are a composed alert/follow-up view without authoritative unified server filtering or pagination. Credit/EMI filters a capped loaded set and exports that loaded set. Some exports use offset pagination without a stable snapshot; relationship searches can hit a 200-related-record ceiling. Filters, summaries and exports are not uniformly normalized across every module. No per-module end-to-end checks demonstrate finding data beyond page one. |
| UIF-03 Services & Rates | **Implemented locally, visual acceptance pending.** Search/filter/export and shared dialog changes exist. | It is scheduled for removal in FINAL-01; verify stability only. Do not spend on new standalone service functionality. No rendered reference comparison. |
| UIF-04 customer/project workspaces | **Improved locally, incomplete.** Customer financial history is paged and excludes cancelled refunds from cash-outflow calculations. Project workspace has display and update adjustments; milestone replacement was changed to avoid unnecessary delete/reinsert. | No actual visual/browser verification or connected reconciliation. Project assignments/services/compensation updates are not one atomic backend transaction. Completion status can race pending milestones. Customer/project summaries need reconciliation against complete, filtered source records. |
| UIF-05 administrator consistency | **Partial.** Shared styling and dialog primitives exist; audit logs now query actual admin events and avoid exposing raw metadata. Settings and website-settings sidebar links are removed; routes redirect to admin/reviews. | No exhaustive raw UUID/technical enum/action audit, no full visual consistency pass, and several current navigation modules are scheduled to be retired. Actual access control and record-context accuracy for audit logs are not confirmed in an authenticated session. |
| UIF-06 release/verification | **Not complete.** Current typecheck and focused tests pass; current lint has 0 errors/80 warnings. | Exact-snapshot production build, actual responsive pages, button/actions, authorization, real connected financial persistence, performance timings, commit, push, Vercel deploy, and deployed revision verification are missing. |
| Financial summaries vs filtered reports | **Inconsistent.** Some list cards explicitly state page-scoped totals; some exports contain broader filtered data. | Must establish shared filter semantics and distinguish period activity from as-of balances; aggregate totals must be computed server-side over the full matching dataset, never the current page only. Verify exported rows and totals against the same criteria. |
| Transaction safety | **Critical gaps remain.** Invoice/payment/advance and some payout paths call atomic RPCs and/or use idempotency keys. Refund PDF now rejects cancelled vouchers. | EMI plan creation still has a multi-step write path. Lead conversion is a multi-step path and is queued for retirement. Project updates can partially apply. Refund creation's retry/idempotency contract and concurrent behavior have not been proven. Client request keys alone do not prove backend uniqueness or atomicity. No connected concurrency/retry tests were run. |

## Stage B — FINAL-01 status already present locally

Stage B work has started in the same uncommitted worktree before Stage A was released. Keep it; do not reset it. It must be separated from the Stage A release checkpoint.

| Area | Current state | Remaining work |
| --- | --- | --- |
| Expense budget/variance and recurring UI | **Partially implemented locally.** Budget/variance panels and ordinary recurring creation controls were removed from Expenses. Historical recurring processing remains in data code. | Remove/retire schedule management and audit active obligations without silently cancelling commitments. Verify customer-wise filter, date/status/category/search/export, matching totals, and audited correction flow. |
| Customer-wise Expenses | **Implemented locally, verification pending.** An explicit customer filter and server query are present; incurred/paid/payable cards are labeled as current-page amounts. | Full-filter financial aggregates, project-linked expenses beyond relation limits, all dates/statuses, responsive rendering and export reconciliation remain. |
| Settings interfaces | **Partially implemented locally.** Sidebar entries removed and routes redirect. | Check all deep links, dashboard references, required protected configuration, website content management, security/MFA and public content persistence before retiring any implementation. Do not remove underlying company/security configuration. |
| Universal XLSX/CSV | **Implemented locally, partial.** A real XLSX writer, formula-safe CSV, and multiple page integrations exist. Eight focused export/refund/referral/control tests pass. | Several exports are explicitly limited to loaded records; formats/metadata/totals are not yet uniform across all retained pages. Verify actual downloaded files for every retained module. |
| Retired modules | **Not implemented.** Services & Rates, Leads & CRM, Calendar, and Credit & EMI remain active routes/navigation; agreements and advertising spend need dependency review. | Remove active workflows/navigation and safely route old URLs only after dependency and data-preservation review. Preserve historical records and public inquiry/application persistence. |
| Invoice workflow and numbering | **Partial foundation exists.** A central invoice creation page and atomic invoice creation RPC already exist. | Simplify direct service entry, Tax/Advance types, remove rate-card/recurring dependency, define rollover policy, unify new numbering concurrency-safely, preserve historic identities and separate voucher/credit-note series. |
| Supplied invoice document | **Deferred as instructed.** The provided sample/reference remains the authority; this phase did not implement it. | After billing rules stabilize, match the supplied layout, generate representative PDFs and inspect every page. Do not alter historical snapshots. Keep pre-existing `invoice-pdf.ts` work isolated pending review. |
| EMI/Advances/notifications | **Not restructured.** Existing standalone Credit & EMI and advance-order flows remain. Notifications are not authoritative over the full due-obligation set. | Move new plans to invoice creation, add atomic/idempotent schedule RPCs, correct advances/allocations, create due-date reminders and explicit sound enablement, then test settlement and race cases. |
| Expenses/internship/cancel actions | **Partial.** Some expense UI simplification exists; internship and historical cancel/refund corrections are present. | Two allowed payment methods, reason-enforced cancellation, audit trails, only Pending/Selected/Rejected statuses, and all retained actions require backend and browser verification. |

## Ordered implementation and release plan

1. **Freeze and classify current diff.** Keep all existing local changes. Label each hunk Stage A, Stage B, or unrelated. Explicitly quarantine the invoice PDF/`tsconfig`/asset work. No destructive cleanup.
2. **Finish Stage A backend and transaction gates.** Harden retained refund retry, project assignment/service/compensation updates and any remaining financial writes with server-side idempotency, atomicity, concurrency protection and audit reasons. Disable unsafe operations while Leads exists; do not expand its features.
3. **Finish Stage A list semantics.** Define module-specific date basis and a shared server filter contract. Complete notifications. Keep Credit/EMI's safe read/settlement behavior until Stage B. Make page rows, counts, summaries and exports share filters; label period activity vs as-of balances. Add coverage proving records outside page one are found.
4. **Finish Stage A workspaces/forms.** Convert retained forms, including the requested onboarding, payment/refund and payout paths; reconcile customer/project workspace calculations to full matching financial records. Verify milestone/project completion behavior without rewriting history.
5. **Stage A verification.** Render actual forms/pages in an authorized local/isolated app session at desktop, laptop, tablet and mobile; verify actions/keyboard/loading/errors. Run TypeScript, lint, current-snapshot production build, focused tests and regressions. Use only synthetic fixtures in an isolated test database, never production. Record screenshots and test artifacts.
6. **Stage A release checkpoint.** Review and stage only Stage A hunks; preserve Stage B and unrelated local changes. Commit, push to `origin/master`, deploy the matching revision, then verify Vercel Ready and the deployed Git SHA before marking Stage A released.
7. **Stage B dependency and migration design.** Inventory all routes, RPCs, tables, scheduled jobs, reports and cross-module dependencies for removed modules. Keep historical schema/data. Design forward-only migrations and audited recurring-obligation transition; do not apply until static review and isolated validation.
8. **Stage B billing core.** Build direct-entry tax/advance invoices, unified concurrency-safe numbering, invoice-origin EMI/advance, immutable payment history, atomic settlement and cancellation. Add backend constraints/idempotency, then scenario and concurrency tests in isolated infrastructure.
9. **Stage B operations and retirement.** Remove obsolete modules and ordinary recurring controls, simplify expenses and internship states, implement due-date notifications/sound, correct cancel/archive actions and retain necessary protected configuration/public CMS persistence.
10. **Invoice reference and final verification.** Once billing model is stable, implement the supplied invoice layout without rewriting issued snapshots. Render/inspect invoice and receipt PDFs. Run full test/typecheck/lint/build, responsive browser and download checks, audit logs, authorization, filtered export parity and connected performance checks.
11. **Stage B release.** Review staged scope, commit, push, deploy and confirm deployed SHA/Ready status. Do not release a known unsafe write path or incompatible migration.

## Release blockers and owner actions

- No isolated Cenexa Supabase project is available. Required owner action before connected synthetic financial acceptance: provide a disposable/staging Supabase project or authorize creation of one. Production data will not be used for test transactions.
- Browser automation host was unavailable in the prior attempt. Required for visual acceptance: restore browser automation or provide an authorized authenticated test session; do not bypass MFA.
- Confirm the approved unified invoice-numbering year rollover (calendar year versus financial year) before implementing its sequence. Existing user requirements request a defined rollover but leave the policy unspecified.
- The exact invoice reference is present in conversation, including the supplied sample link/image; preserve it for Stage B document implementation. No additional invoice redesign input is needed unless the linked reference becomes unavailable.
- The previously identified Urban duplicate advance requires an authorized, audited correction after read-only inspection of current records and dependencies. No production correction has been made.

No migration, commit, push, production write, or Vercel deployment was performed as part of this audit.
